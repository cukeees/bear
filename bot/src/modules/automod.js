// Automod: invites, links, bad words, caps, mention spam, emoji spam, message spam, repeated messages, zalgo,
// @everyone attempts, new accounts, raid detection (many joins at once → lockdown), join gate.
import { SlashCommandBuilder as S, PermissionFlagsBits as P } from 'discord.js';
import { B } from '../bear.js';
import { settings, update } from '../db.js';
import { embed, ok, fail, say, COLOR, isMod, cut } from '../util.js';
import { addCase, warnEscalate, lockdown } from './moderation.js';
import { sendModLog } from './logging.js';
import { log } from '../log.js';

const recent = new Map(); // guild:user → [timestamps]
const lastMsg = new Map(); // guild:user → { text, n }
const joins = new Map(); // guild → [timestamps]
const raidUntil = new Map();
const INVITE = /(?:discord(?:app)?\.com\/invite|discord\.gg|dsc\.gg|invite\.gg)\/[\w-]+/i;
const LINK = /https?:\/\/([^\s/<>]+)[^\s<>]*/gi;
const EMOJI = /<a?:\w+:\d+>|\p{Extended_Pictographic}/gu;
const ZALGO = /[\u0300-\u036f\u0489]{4,}/;

export function check(msg, s) {
  const a = s.automod, text = msg.content || '';
  const key = msg.guild.id + ':' + msg.author.id, now = Date.now();
  if (a.invites && INVITE.test(text)) {
    const codes = text.match(new RegExp(INVITE.source, 'gi')) || [];
    const own = codes.every(c => a.linkAllow.some(x => c.toLowerCase().includes(x.toLowerCase())));
    if (!own) return 'posting invite links';
  }
  if (a.links) {
    for (const m of text.matchAll(LINK)) {
      const host = m[1].toLowerCase().replace(/^www\./, '');
      if (!a.linkAllow.some(x => host === x.split('/')[0].toLowerCase() || host.endsWith('.' + x.split('/')[0].toLowerCase()))) return 'posting links';
    }
  }
  if (a.badwords.length) {
    const low = ' ' + text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}*]+/gu, ' ') + ' ';
    for (const w of a.badwords) {
      const t = w.toLowerCase();
      if (t.includes('*') ? new RegExp('(^|\\s)' + t.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '\\S*') + '(\\s|$)').test(low) : low.includes(' ' + t + ' ')) return 'a blocked word';
    }
  }
  if (a.caps) { const letters = text.replace(/[^a-zA-Z]/g, ''); if (letters.length >= a.capsMin && letters.replace(/[^A-Z]/g, '').length / letters.length * 100 >= a.capsPercent) return 'too many capital letters'; }
  if (a.mentions && msg.mentions.users.size + msg.mentions.roles.size >= a.mentions) return 'mass mentions';
  if (a.massPing && /@(everyone|here)/.test(text) && !msg.member.permissions.has(P.MentionEveryone)) return 'trying to ping everyone';
  if (a.emojis && (text.match(EMOJI) || []).length >= a.emojis) return 'emoji spam';
  if (a.lines && text.split('\n').length > a.lines) return 'too many lines';
  if (a.zalgo && ZALGO.test(text)) return 'zalgo text';
  if (a.spamCount) {
    const arr = (recent.get(key) || []).filter(t => now - t < a.spamSeconds * 1000); arr.push(now); recent.set(key, arr);
    if (arr.length >= a.spamCount) { recent.set(key, []); return 'sending messages too fast'; }
  }
  if (a.duplicates && text.length > 3) {
    const l = lastMsg.get(key);
    if (l && l.text === text && now - l.at < 60e3) { l.n++; l.at = now; if (l.n >= 3) { l.n = 0; return 'repeating the same message'; } }
    else lastMsg.set(key, { text, n: 1, at: now });
  }
  return null;
}

async function punish(msg, why, s) {
  const a = s.automod, m = msg.member;
  msg.bearRemoved = true; await msg.delete().catch(() => { });
  const note = await msg.channel.send({ content: `${msg.author}`, embeds: [embed(`🧸 Your message was removed for **${why}**.`, { color: COLOR.warn })] }).catch(() => null);
  if (note) setTimeout(() => note.delete().catch(() => { }), 6000);
  const reason = `[automod] ${why}`;
  try {
    if (a.action === 'warn') { addCase(msg.guild, 'warn', m.id, B.client.user.id, reason); await warnEscalate(msg.guild, m, B.client.user.id); }
    else if (a.action === 'timeout') { await m.timeout(a.timeoutMinutes * 60e3, reason); addCase(msg.guild, 'timeout', m.id, B.client.user.id, reason, Date.now() + a.timeoutMinutes * 60e3); }
    else if (a.action === 'kick') { await m.kick(reason); addCase(msg.guild, 'kick', m.id, B.client.user.id, reason); }
    else if (a.action === 'ban') { await m.ban({ reason }); addCase(msg.guild, 'ban', m.id, B.client.user.id, reason); }
    else sendModLog(msg.guild, embed(`🛡️ **Automod** removed a message from ${msg.author} in ${msg.channel} for **${why}**\n> ${cut(msg.content, 900)}`, { color: COLOR.warn, time: true }));
  } catch (e) { log.warn('automod action failed:', e.message); }
}

export function register() {
  B.on('messageCreate', async msg => {
    if (!msg.guild || msg.author.bot || !msg.member) return;
    const s = settings(msg.guild); if (!s.automod.enabled) return;
    if (isMod(msg.member, P.ManageMessages)) return;
    if (s.automod.ignoreChannels.includes(msg.channelId) || s.automod.ignoreChannels.includes(msg.channel.parentId)) return;
    if (s.automod.ignoreRoles.some(r => msg.member.roles.cache.has(r))) return;
    const why = check(msg, s);
    if (why) await punish(msg, why, s);
  });

  // raids + join gate
  B.on('guildMemberAdd', async m => {
    const s = settings(m.guild), a = s.automod, g = s.joinGate;
    if (g.enabled && !m.user.bot) {
      const young = g.minAgeDays && Date.now() - m.user.createdTimestamp < g.minAgeDays * 86400e3, noPic = g.noAvatar && !m.user.avatar;
      if (young || noPic) {
        const why = `[join gate] ${young ? `account younger than ${g.minAgeDays} days` : 'no profile picture'}`;
        await m.send({ embeds: [embed(`You can't join **${m.guild.name}** yet: ${young ? `your account must be at least ${g.minAgeDays} days old` : 'please add a profile picture first'}.`, { color: COLOR.warn })] }).catch(() => { });
        if (g.action === 'ban') await m.ban({ reason: why }).catch(() => { }); else await m.kick(why).catch(() => { });
        addCase(m.guild, g.action === 'ban' ? 'ban' : 'kick', m.id, B.client.user.id, why);
        return;
      }
    }
    if (!a.enabled || !a.raid) return;
    const now = Date.now(), arr = (joins.get(m.guild.id) || []).filter(t => now - t < a.raidSeconds * 1000); arr.push(now); joins.set(m.guild.id, arr);
    if (arr.length >= a.raidJoins && !(raidUntil.get(m.guild.id) > now)) {
      raidUntil.set(m.guild.id, now + 10 * 60e3);
      log.warn(`[raid] ${m.guild.name}: ${arr.length} joins in ${a.raidSeconds}s`);
      if (a.raidAction === 'lockdown') await lockdown(m.guild, true, 'raid detected');
      sendModLog(m.guild, embed(`🚨 **Raid detected**: ${arr.length} joins in ${a.raidSeconds}s.${a.raidAction === 'lockdown' ? ' Every channel is locked: `/lockdown off` when it\'s over.' : ''}`, { color: COLOR.bad, time: true }));
    }
    if (raidUntil.get(m.guild.id) > now && a.raidAction === 'kick') await m.kick('raid protection').catch(() => { });
  });

  B.slash(new S().setName('automod').setDescription('Automatic moderation').setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand(s => s.setName('on').setDescription('Turn automod on'))
    .addSubcommand(s => s.setName('off').setDescription('Turn automod off'))
    .addSubcommand(s => s.setName('show').setDescription('Show all automod settings'))
    .addSubcommand(s => s.setName('filter').setDescription('Turn a filter on or off')
      .addStringOption(o => o.setName('filter').setDescription('Which').setRequired(true).addChoices(...['invites', 'links', 'caps', 'duplicates', 'zalgo', 'massPing', 'raid'].map(k => ({ name: k, value: k }))))
      .addBooleanOption(o => o.setName('on').setDescription('On or off').setRequired(true)))
    .addSubcommand(s => s.setName('limit').setDescription('Set a number limit (0 = off)')
      .addStringOption(o => o.setName('limit').setDescription('Which').setRequired(true).addChoices(
        { name: 'mentions per message', value: 'mentions' }, { name: 'emojis per message', value: 'emojis' }, { name: 'lines per message', value: 'lines' },
        { name: 'messages for spam', value: 'spamCount' }, { name: 'spam window (seconds)', value: 'spamSeconds' }, { name: 'caps percent', value: 'capsPercent' },
        { name: 'timeout minutes', value: 'timeoutMinutes' }, { name: 'raid: joins', value: 'raidJoins' }, { name: 'raid: seconds', value: 'raidSeconds' }))
      .addIntegerOption(o => o.setName('value').setDescription('Number').setRequired(true).setMinValue(0).setMaxValue(1000)))
    .addSubcommand(s => s.setName('action').setDescription('What happens to someone who breaks a rule')
      .addStringOption(o => o.setName('action').setDescription('Action').setRequired(true).addChoices(...['delete', 'warn', 'timeout', 'kick', 'ban'].map(k => ({ name: k, value: k })))))
    .addSubcommand(s => s.setName('words').setDescription('Blocked words (use * as a wildcard)')
      .addStringOption(o => o.setName('do').setDescription('add / remove / list / clear').setRequired(true).addChoices(...['add', 'remove', 'list', 'clear'].map(k => ({ name: k, value: k }))))
      .addStringOption(o => o.setName('words').setDescription('Words separated by commas')))
    .addSubcommand(s => s.setName('allow').setDescription('Allowed link domains / invites')
      .addStringOption(o => o.setName('do').setDescription('add / remove / list').setRequired(true).addChoices(...['add', 'remove', 'list'].map(k => ({ name: k, value: k }))))
      .addStringOption(o => o.setName('domain').setDescription('e.g. youtube.com or discord.gg/cukees')))
    .addSubcommand(s => s.setName('ignore').setDescription('Automod ignores a channel or role')
      .addChannelOption(o => o.setName('channel').setDescription('Channel or category')).addRoleOption(o => o.setName('role').setDescription('Role')))
    .addSubcommand(s => s.setName('unignore').setDescription('Stop ignoring a channel or role')
      .addChannelOption(o => o.setName('channel').setDescription('Channel or category')).addRoleOption(o => o.setName('role').setDescription('Role')))
    .addSubcommand(s => s.setName('joingate').setDescription('Keep out brand-new or picture-less accounts')
      .addBooleanOption(o => o.setName('on').setDescription('On or off').setRequired(true)).addIntegerOption(o => o.setName('min_age_days').setDescription('Account must be at least … days old').setMinValue(0).setMaxValue(365))
      .addBooleanOption(o => o.setName('need_avatar').setDescription('Kick accounts without a profile picture')).addStringOption(o => o.setName('action').setDescription('kick or ban').addChoices({ name: 'kick', value: 'kick' }, { name: 'ban', value: 'ban' }))), async i => {
    const sub = i.options.getSubcommand();
    if (sub === 'on' || sub === 'off') { update(i.guild, s => { s.automod.enabled = sub === 'on'; }); return ok(i, `Automod is **${sub}**.`); }
    if (sub === 'filter') { update(i.guild, s => { s.automod[i.options.getString('filter')] = i.options.getBoolean('on'); }); return ok(i, `**${i.options.getString('filter')}** filter ${i.options.getBoolean('on') ? 'on' : 'off'}.`); }
    if (sub === 'limit') { update(i.guild, s => { s.automod[i.options.getString('limit')] = i.options.getInteger('value'); }); return ok(i, `**${i.options.getString('limit')}** = ${i.options.getInteger('value')}.`); }
    if (sub === 'action') { update(i.guild, s => { s.automod.action = i.options.getString('action'); }); return ok(i, `Rule breakers now get: **${i.options.getString('action')}**.`); }
    if (sub === 'words') {
      const d = i.options.getString('do'), w = (i.options.getString('words') || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
      const s = update(i.guild, s => { if (d === 'add') s.automod.badwords = [...new Set([...s.automod.badwords, ...w])]; if (d === 'remove') s.automod.badwords = s.automod.badwords.filter(x => !w.includes(x)); if (d === 'clear') s.automod.badwords = []; });
      return say(i, `🚫 Blocked words (${s.automod.badwords.length}): ${s.automod.badwords.map(x => `||${x}||`).join(', ') || 'none'}`, { ephemeral: true });
    }
    if (sub === 'allow') {
      const d = i.options.getString('do'), w = (i.options.getString('domain') || '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').trim();
      if (d !== 'list' && !w) return fail(i, 'Give a domain.');
      const s = update(i.guild, s => { if (d === 'add') s.automod.linkAllow = [...new Set([...s.automod.linkAllow, w])]; if (d === 'remove') s.automod.linkAllow = s.automod.linkAllow.filter(x => x !== w); });
      return say(i, `✅ Allowed: ${s.automod.linkAllow.map(x => `\`${x}\``).join(', ') || 'none'}`, { ephemeral: true });
    }
    if (sub === 'ignore' || sub === 'unignore') {
      const c = i.options.getChannel('channel'), r = i.options.getRole('role'); if (!c && !r) return fail(i, 'Pick a channel or a role.');
      update(i.guild, s => { const add = sub === 'ignore'; const f = (arr, id) => add ? [...new Set([...arr, id])] : arr.filter(x => x !== id); if (c) s.automod.ignoreChannels = f(s.automod.ignoreChannels, c.id); if (r) s.automod.ignoreRoles = f(s.automod.ignoreRoles, r.id); });
      return ok(i, `Automod ${sub === 'ignore' ? 'ignores' : 'watches'} ${[c, r].filter(Boolean).join(' and ')} ${sub === 'ignore' ? 'now' : 'again'}.`);
    }
    if (sub === 'joingate') {
      update(i.guild, s => { s.joinGate.enabled = i.options.getBoolean('on'); const a = i.options.getInteger('min_age_days'), v = i.options.getBoolean('need_avatar'), ac = i.options.getString('action'); if (a != null) s.joinGate.minAgeDays = a; if (v != null) s.joinGate.noAvatar = v; if (ac) s.joinGate.action = ac; });
      const g = settings(i.guild).joinGate; return ok(i, `Join gate **${g.enabled ? 'on' : 'off'}** · min age ${g.minAgeDays}d · needs avatar ${g.noAvatar ? 'yes' : 'no'} · action ${g.action}`);
    }
    const a = settings(i.guild).automod, on = v => v ? '🟢' : '⚫';
    say(i, embed([
      `**Automod:** ${a.enabled ? '🟢 on' : '⚫ off'} · action **${a.action}**${a.action === 'timeout' ? ` (${a.timeoutMinutes} min)` : ''}`,
      `${on(a.invites)} invites  ${on(a.links)} links  ${on(a.caps)} caps (${a.capsPercent}%)  ${on(a.duplicates)} repeats  ${on(a.zalgo)} zalgo  ${on(a.massPing)} @everyone`,
      `**Limits:** mentions ${a.mentions || 'off'} · emojis ${a.emojis || 'off'} · lines ${a.lines || 'off'} · spam ${a.spamCount ? `${a.spamCount} msgs / ${a.spamSeconds}s` : 'off'}`,
      `**Raid:** ${on(a.raid)} ${a.raidJoins} joins / ${a.raidSeconds}s → ${a.raidAction}`,
      `**Blocked words:** ${a.badwords.length} · **Allowed:** ${a.linkAllow.join(', ') || '—'}`,
      `**Ignored:** ${[...a.ignoreChannels.map(c => `<#${c}>`), ...a.ignoreRoles.map(r => `<@&${r}>`)].join(' ') || '—'}`,
    ].join('\n'), { title: '🛡️ Automod' }), { ephemeral: true });
  });
}
