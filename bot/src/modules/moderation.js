// Moderation: ban, kick, timeout, warn (with automatic punishments), purge, lock, slowmode, roles, nicknames, cases, notes.
import { SlashCommandBuilder as S, PermissionFlagsBits as P, ChannelType } from 'discord.js';
import { B } from '../bear.js';
import { db, settings } from '../db.js';
import { embed, say, ok, fail, parseTime, dur, ts, cut, hierarchy, COLOR, chunk } from '../util.js';
import { log } from '../log.js';
import { sendModLog } from './logging.js';

const ICON = { ban: '🔨', unban: '🕊️', kick: '👢', timeout: '🔇', untimeout: '🔊', warn: '⚠️', softban: '🧹', note: '📝', tempban: '⏳', unwarn: '♻️', massban: '🔨' };

export function addCase(guild, type, user, mod, reason, until = null) {
  const num = (db.get('SELECT MAX(num) AS n FROM cases WHERE guild = ?', guild.id)?.n || 0) + 1;
  db.run('INSERT INTO cases (guild, num, type, user, mod, reason, at, until) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', guild.id, num, type, user, mod, reason || null, Date.now(), until);
  const e = embed(`**${ICON[type] || '•'} ${type.toUpperCase()}** · case #${num}\n**User:** <@${user}> (\`${user}\`)\n**Moderator:** <@${mod}>\n**Reason:** ${reason || '—'}${until ? `\n**Until:** ${ts(until, 'f')} (${ts(until)})` : ''}`, { color: type.startsWith('un') ? COLOR.ok : COLOR.warn, time: true });
  sendModLog(guild, e);
  log.info(`[mod] ${guild.name}: ${type} ${user} by ${mod}${reason ? ' — ' + reason : ''}`);
  return num;
}
async function dm(user, guild, text) { if (!settings(guild).dmOnAction) return; try { await user.send({ embeds: [embed(text, { footer: guild.name, color: COLOR.warn })] }); } catch { } }
const reasonOpt = o => o.setName('reason').setDescription('Why (shown in the log and DMed to them)').setMaxLength(500);

// what happens automatically at N warnings ("timeout:60", "kick", "ban")
export async function warnEscalate(guild, member, mod) {
  const n = db.get('SELECT COUNT(*) AS n FROM cases WHERE guild = ? AND user = ? AND type = ? AND active = 1', guild.id, member.id, 'warn').n;
  const act = settings(guild).warnActions[String(n)];
  if (!act) return null;
  const why = `Reached ${n} warnings`;
  try {
    if (act.startsWith('timeout')) { const min = +act.split(':')[1] || 60; await member.timeout(min * 60e3, why); addCase(guild, 'timeout', member.id, mod, why, Date.now() + min * 60e3); return `timed out for ${dur(min * 60e3)}`; }
    if (act === 'kick') { await member.kick(why); addCase(guild, 'kick', member.id, mod, why); return 'kicked'; }
    if (act === 'ban') { await member.ban({ reason: why }); addCase(guild, 'ban', member.id, mod, why); return 'banned'; }
  } catch (e) { log.warn('warn escalation failed', e.message); }
  return null;
}

export function register() {
  B.slash(new S().setName('ban').setDescription('Ban someone (optionally for a while)').setDefaultMemberPermissions(P.BanMembers)
    .addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)).addStringOption(reasonOpt)
    .addStringOption(o => o.setName('duration').setDescription('Temporary ban, e.g. 7d, 12h (empty = forever)'))
    .addIntegerOption(o => o.setName('delete_days').setDescription('Delete their messages from the last … days').setMinValue(0).setMaxValue(7)), async i => {
    const user = i.options.getUser('user'), reason = i.options.getString('reason'), d = parseTime(i.options.getString('duration'));
    const member = await i.guild.members.fetch(user.id).catch(() => null);
    const bad = member && hierarchy(i.member, member, i.guild.members.me); if (bad) return fail(i, bad);
    await dm(user, i.guild, `You were banned from **${i.guild.name}**${d ? ` for ${dur(d)}` : ''}.${reason ? `\nReason: ${reason}` : ''}`);
    await i.guild.bans.create(user.id, { reason: `${i.user.tag}: ${reason || 'no reason'}`, deleteMessageSeconds: (i.options.getInteger('delete_days') || 0) * 86400 });
    const n = addCase(i.guild, d ? 'tempban' : 'ban', user.id, i.user.id, reason, d ? Date.now() + d : null);
    ok(i, `**${user.tag}** was banned${d ? ` for ${dur(d)}` : ''}. (case #${n})`);
  });
  B.slash(new S().setName('unban').setDescription('Unban someone').setDefaultMemberPermissions(P.BanMembers)
    .addStringOption(o => o.setName('user_id').setDescription('Their user ID').setRequired(true).setAutocomplete(true)).addStringOption(reasonOpt), async i => {
    const id = i.options.getString('user_id').replace(/\D/g, '');
    await i.guild.bans.remove(id, i.options.getString('reason') || undefined).catch(() => null) ?? null;
    db.run('UPDATE cases SET active = 0 WHERE guild = ? AND user = ? AND type IN (\'ban\',\'tempban\')', i.guild.id, id);
    const n = addCase(i.guild, 'unban', id, i.user.id, i.options.getString('reason'));
    ok(i, `<@${id}> was unbanned. (case #${n})`);
  }, { auto: async i => { const q = i.options.getFocused().toLowerCase(); const bans = await i.guild.bans.fetch().catch(() => new Map()); return [...bans.values()].filter(b => (b.user.tag + b.user.id).toLowerCase().includes(q)).slice(0, 25).map(b => ({ name: `${b.user.tag} (${b.user.id})`, value: b.user.id })); } });
  B.slash(new S().setName('softban').setDescription('Ban + unban to wipe their recent messages').setDefaultMemberPermissions(P.BanMembers)
    .addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)).addStringOption(reasonOpt), async i => {
    const user = i.options.getUser('user'), member = await i.guild.members.fetch(user.id).catch(() => null);
    const bad = member && hierarchy(i.member, member, i.guild.members.me); if (bad) return fail(i, bad);
    await i.guild.bans.create(user.id, { reason: 'softban', deleteMessageSeconds: 7 * 86400 });
    await i.guild.bans.remove(user.id, 'softban');
    ok(i, `**${user.tag}** was softbanned. (case #${addCase(i.guild, 'softban', user.id, i.user.id, i.options.getString('reason'))})`);
  });
  B.slash(new S().setName('massban').setDescription('Ban many user IDs at once (raids)').setDefaultMemberPermissions(P.Administrator)
    .addStringOption(o => o.setName('ids').setDescription('User IDs separated by spaces or commas').setRequired(true)).addStringOption(reasonOpt), async i => {
    const ids = [...new Set(i.options.getString('ids').match(/\d{17,20}/g) || [])].slice(0, 200);
    if (!ids.length) return fail(i, 'No user IDs found.');
    await i.deferReply();
    const res = await i.guild.bans.bulkCreate(ids, { reason: i.options.getString('reason') || 'massban' }).catch(e => ({ error: e.message }));
    if (res.error) return fail(i, res.error);
    addCase(i.guild, 'massban', ids.join(','), i.user.id, `${res.bannedUsers.length} users: ${i.options.getString('reason') || ''}`);
    ok(i, `Banned **${res.bannedUsers.length}** of ${ids.length}.`);
  });
  B.slash(new S().setName('kick').setDescription('Kick someone').setDefaultMemberPermissions(P.KickMembers)
    .addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)).addStringOption(reasonOpt), async i => {
    const member = i.options.getMember('user'); if (!member) return fail(i, 'They aren\'t in this server.');
    const bad = hierarchy(i.member, member, i.guild.members.me); if (bad) return fail(i, bad);
    const reason = i.options.getString('reason');
    await dm(member.user, i.guild, `You were kicked from **${i.guild.name}**.${reason ? `\nReason: ${reason}` : ''}`);
    await member.kick(`${i.user.tag}: ${reason || 'no reason'}`);
    ok(i, `**${member.user.tag}** was kicked. (case #${addCase(i.guild, 'kick', member.id, i.user.id, reason)})`);
  });
  B.slash(new S().setName('timeout').setDescription('Mute someone for a while (Discord timeout)').setDefaultMemberPermissions(P.ModerateMembers)
    .addUserOption(o => o.setName('user').setDescription('Who').setRequired(true))
    .addStringOption(o => o.setName('duration').setDescription('e.g. 10m, 2h, 1d (max 28d)').setRequired(true)).addStringOption(reasonOpt), async i => {
    const member = i.options.getMember('user'); if (!member) return fail(i, 'They aren\'t in this server.');
    const bad = hierarchy(i.member, member, i.guild.members.me); if (bad) return fail(i, bad);
    const d = parseTime(i.options.getString('duration')); if (!d || d > 28 * 86400e3) return fail(i, 'Give a time between 1s and 28d, like `10m` or `2h`.');
    const reason = i.options.getString('reason');
    await member.timeout(d, `${i.user.tag}: ${reason || 'no reason'}`);
    await dm(member.user, i.guild, `You were timed out in **${i.guild.name}** for ${dur(d)}.${reason ? `\nReason: ${reason}` : ''}`);
    ok(i, `**${member.user.tag}** is timed out for ${dur(d)}. (case #${addCase(i.guild, 'timeout', member.id, i.user.id, reason, Date.now() + d)})`);
  });
  B.slash(new S().setName('untimeout').setDescription('Remove someone\'s timeout').setDefaultMemberPermissions(P.ModerateMembers)
    .addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)).addStringOption(reasonOpt), async i => {
    const member = i.options.getMember('user'); if (!member) return fail(i, 'They aren\'t in this server.');
    await member.timeout(null, i.options.getString('reason') || undefined);
    ok(i, `**${member.user.tag}** can talk again. (case #${addCase(i.guild, 'untimeout', member.id, i.user.id, i.options.getString('reason'))})`);
  });

  /* ---------- warnings ---------- */
  B.slash(new S().setName('warn').setDescription('Warn someone (punishments kick in automatically, see /config warnings)').setDefaultMemberPermissions(P.ModerateMembers)
    .addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)).addStringOption(o => reasonOpt(o).setRequired(true)), async i => {
    const member = i.options.getMember('user'); if (!member) return fail(i, 'They aren\'t in this server.');
    const bad = hierarchy(i.member, member, i.guild.members.me); if (bad) return fail(i, bad);
    const reason = i.options.getString('reason'), n = addCase(i.guild, 'warn', member.id, i.user.id, reason);
    const count = db.get('SELECT COUNT(*) AS n FROM cases WHERE guild = ? AND user = ? AND type = \'warn\' AND active = 1', i.guild.id, member.id).n;
    await dm(member.user, i.guild, `You got a warning in **${i.guild.name}** (${count} total).\nReason: ${reason}`);
    const auto = await warnEscalate(i.guild, member, i.client.user.id);
    ok(i, `**${member.user.tag}** was warned (${count} active). case #${n}${auto ? `\nThey were automatically **${auto}**.` : ''}`);
  });
  B.slash(new S().setName('warnings').setDescription('See someone\'s warnings and cases').setDefaultMemberPermissions(P.ModerateMembers)
    .addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)), async i => {
    const u = i.options.getUser('user');
    const rows = db.all('SELECT * FROM cases WHERE guild = ? AND user = ? ORDER BY num DESC LIMIT 25', i.guild.id, u.id);
    const notes = db.all('SELECT * FROM notes WHERE guild = ? AND user = ? ORDER BY id DESC LIMIT 5', i.guild.id, u.id);
    if (!rows.length && !notes.length) return say(i, `**${u.tag}** has a clean record 🧸`, { ephemeral: true });
    const warns = rows.filter(r => r.type === 'warn' && r.active).length;
    const lines = rows.map(r => `\`#${r.num}\` ${ICON[r.type] || '•'} **${r.type}**${r.type === 'warn' && !r.active ? ' ~~(cleared)~~' : ''} · ${ts(r.at, 'd')} · <@${r.mod}>\n> ${cut(r.reason || '—', 120)}`);
    if (notes.length) lines.push('', '**Notes**', ...notes.map(n => `📝 ${cut(n.text, 150)} — <@${n.author}> ${ts(n.at, 'd')}`));
    say(i, embed(lines.join('\n'), { title: `${u.tag} · ${warns} active warning${warns === 1 ? '' : 's'}`, thumb: u.displayAvatarURL() }), { ephemeral: true });
  });
  B.slash(new S().setName('unwarn').setDescription('Remove a warning').setDefaultMemberPermissions(P.ModerateMembers)
    .addIntegerOption(o => o.setName('case').setDescription('Case number from /warnings').setRequired(true)), async i => {
    const r = db.run('UPDATE cases SET active = 0 WHERE guild = ? AND num = ? AND type = \'warn\'', i.guild.id, i.options.getInteger('case'));
    r.changes ? ok(i, `Warning #${i.options.getInteger('case')} removed.`) : fail(i, 'No warning with that number.');
  });
  B.slash(new S().setName('clearwarns').setDescription('Clear all of someone\'s warnings').setDefaultMemberPermissions(P.ModerateMembers)
    .addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)), async i => {
    const u = i.options.getUser('user'); const r = db.run('UPDATE cases SET active = 0 WHERE guild = ? AND user = ? AND type = \'warn\'', i.guild.id, u.id);
    ok(i, `Cleared ${r.changes} warning(s) for **${u.tag}**.`);
  });
  B.slash(new S().setName('case').setDescription('Look up or edit a moderation case').setDefaultMemberPermissions(P.ModerateMembers)
    .addSubcommand(s => s.setName('view').setDescription('Show a case').addIntegerOption(o => o.setName('number').setDescription('Case #').setRequired(true)))
    .addSubcommand(s => s.setName('reason').setDescription('Change a case\'s reason').addIntegerOption(o => o.setName('number').setDescription('Case #').setRequired(true)).addStringOption(o => o.setName('reason').setDescription('New reason').setRequired(true)))
    .addSubcommand(s => s.setName('recent').setDescription('The latest cases in this server')), async i => {
    const sub = i.options.getSubcommand();
    if (sub === 'recent') {
      const rows = db.all('SELECT * FROM cases WHERE guild = ? ORDER BY num DESC LIMIT 15', i.guild.id);
      return say(i, embed(rows.map(r => `\`#${r.num}\` ${ICON[r.type] || '•'} **${r.type}** <@${r.user.split(',')[0]}> by <@${r.mod}> ${ts(r.at)}`).join('\n') || 'No cases yet.', { title: 'Recent cases' }), { ephemeral: true });
    }
    const r = db.get('SELECT * FROM cases WHERE guild = ? AND num = ?', i.guild.id, i.options.getInteger('number'));
    if (!r) return fail(i, 'No case with that number.');
    if (sub === 'reason') { db.run('UPDATE cases SET reason = ? WHERE id = ?', i.options.getString('reason'), r.id); return ok(i, `Case #${r.num} updated.`); }
    say(i, embed(`**Type:** ${ICON[r.type] || ''} ${r.type}\n**User:** <@${r.user}> (\`${r.user}\`)\n**Moderator:** <@${r.mod}>\n**When:** ${ts(r.at, 'f')}\n**Reason:** ${r.reason || '—'}${r.until ? `\n**Until:** ${ts(r.until, 'f')}` : ''}${r.type === 'warn' ? `\n**Active:** ${r.active ? 'yes' : 'no'}` : ''}`, { title: `Case #${r.num}` }), { ephemeral: true });
  });
  B.slash(new S().setName('note').setDescription('Private staff notes about a member').setDefaultMemberPermissions(P.ModerateMembers)
    .addSubcommand(s => s.setName('add').setDescription('Add a note').addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)).addStringOption(o => o.setName('text').setDescription('Note').setRequired(true).setMaxLength(1000)))
    .addSubcommand(s => s.setName('list').setDescription('Show notes').addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)))
    .addSubcommand(s => s.setName('delete').setDescription('Delete a note').addIntegerOption(o => o.setName('id').setDescription('Note id from /note list').setRequired(true))), async i => {
    const sub = i.options.getSubcommand();
    if (sub === 'add') { db.run('INSERT INTO notes (guild, user, author, text, at) VALUES (?, ?, ?, ?, ?)', i.guild.id, i.options.getUser('user').id, i.user.id, i.options.getString('text'), Date.now()); return ok(i, 'Note saved.', { ephemeral: true }); }
    if (sub === 'delete') { const r = db.run('DELETE FROM notes WHERE guild = ? AND id = ?', i.guild.id, i.options.getInteger('id')); return r.changes ? ok(i, 'Note deleted.', { ephemeral: true }) : fail(i, 'No such note.'); }
    const rows = db.all('SELECT * FROM notes WHERE guild = ? AND user = ? ORDER BY id DESC LIMIT 20', i.guild.id, i.options.getUser('user').id);
    say(i, embed(rows.map(n => `\`${n.id}\` ${cut(n.text, 200)} — <@${n.author}> ${ts(n.at, 'd')}`).join('\n') || 'No notes.', { title: `Notes · ${i.options.getUser('user').tag}` }), { ephemeral: true });
  });

  /* ---------- channels ---------- */
  B.slash(new S().setName('purge').setDescription('Delete many messages at once (up to 1000, younger than 14 days)').setDefaultMemberPermissions(P.ManageMessages)
    .addIntegerOption(o => o.setName('amount').setDescription('How many to check').setRequired(true).setMinValue(1).setMaxValue(1000))
    .addUserOption(o => o.setName('user').setDescription('Only from this person'))
    .addStringOption(o => o.setName('only').setDescription('Only this kind').addChoices(
      { name: 'bots', value: 'bots' }, { name: 'humans', value: 'humans' }, { name: 'links', value: 'links' }, { name: 'files & images', value: 'files' },
      { name: 'invites', value: 'invites' }, { name: 'embeds', value: 'embeds' }, { name: 'mentions', value: 'mentions' }, { name: 'bear\'s own', value: 'me' }))
    .addStringOption(o => o.setName('contains').setDescription('Only messages containing this text')), async i => {
    await i.deferReply({ flags: 64 });
    let left = i.options.getInteger('amount'), deleted = 0, before;
    const u = i.options.getUser('user'), only = i.options.getString('only'), has = i.options.getString('contains')?.toLowerCase();
    const keep = m => (!u || m.author.id === u.id) && (!has || m.content.toLowerCase().includes(has)) && (!only
      || (only === 'bots' && m.author.bot) || (only === 'humans' && !m.author.bot) || (only === 'links' && /https?:\/\//i.test(m.content))
      || (only === 'files' && m.attachments.size) || (only === 'invites' && /discord(?:\.gg|(?:app)?\.com\/invite)\//i.test(m.content))
      || (only === 'embeds' && m.embeds.length) || (only === 'mentions' && (m.mentions.users.size || m.mentions.roles.size)) || (only === 'me' && m.author.id === i.client.user.id));
    while (left > 0) {
      const batch = await i.channel.messages.fetch({ limit: 100, ...(before ? { before } : {}) });
      if (!batch.size) break;
      before = batch.last().id;
      const old = Date.now() - 14 * 86400e3 + 60e3;
      const pickd = [...batch.values()].filter(m => m.createdTimestamp > old && keep(m)).slice(0, left);
      if (pickd.length) { const r = await i.channel.bulkDelete(pickd, true); deleted += r.size; }
      left -= Math.min(left, (u || only || has) ? pickd.length || 100 : 100);
      if (batch.last().createdTimestamp < old) break;
    }
    ok(i, `Deleted **${deleted}** message${deleted === 1 ? '' : 's'}.`);
    log.info(`[mod] ${i.guild.name}: ${i.user.tag} purged ${deleted} in #${i.channel.name}`);
  });
  B.slash(new S().setName('slowmode').setDescription('Set slowmode in this channel').setDefaultMemberPermissions(P.ManageChannels)
    .addStringOption(o => o.setName('time').setDescription('e.g. 5s, 1m, 2h, or off').setRequired(true)), async i => {
    const v = i.options.getString('time'); const d = v === 'off' || v === '0' ? 0 : parseTime(/^\d+$/.test(v) ? v + 's' : v);
    if (d == null || d > 6 * 3600e3) return fail(i, 'Give a time up to 6h, or `off`.');
    await i.channel.setRateLimitPerUser(Math.round(d / 1000));
    ok(i, d ? `Slowmode is now **${dur(d)}**.` : 'Slowmode is off.');
  });
  const lockCh = async (ch, lock, why) => ch.permissionOverwrites.edit(ch.guild.roles.everyone, { SendMessages: lock ? false : null, SendMessagesInThreads: lock ? false : null, AddReactions: lock ? false : null, Connect: ch.isVoiceBased?.() ? (lock ? false : null) : undefined }, { reason: why });
  B.slash(new S().setName('lock').setDescription('Lock a channel (nobody can send)').setDefaultMemberPermissions(P.ManageChannels)
    .addChannelOption(o => o.setName('channel').setDescription('Default: this one')).addStringOption(reasonOpt), async i => {
    const ch = i.options.getChannel('channel') || i.channel; await lockCh(ch, true, i.options.getString('reason') || 'locked');
    if (ch.id !== i.channel.id) ch.send({ embeds: [embed(`🔒 This channel is locked.${i.options.getString('reason') ? `\n${i.options.getString('reason')}` : ''}`, { color: COLOR.warn })] }).catch(() => { });
    ok(i, `🔒 ${ch} is locked.`);
  });
  B.slash(new S().setName('unlock').setDescription('Unlock a channel').setDefaultMemberPermissions(P.ManageChannels)
    .addChannelOption(o => o.setName('channel').setDescription('Default: this one')), async i => {
    const ch = i.options.getChannel('channel') || i.channel; await lockCh(ch, false, 'unlocked'); ok(i, `🔓 ${ch} is unlocked.`);
  });
  B.slash(new S().setName('lockdown').setDescription('Lock or unlock EVERY text channel (raids)').setDefaultMemberPermissions(P.Administrator)
    .addStringOption(o => o.setName('mode').setDescription('on or off').setRequired(true).addChoices({ name: 'on', value: 'on' }, { name: 'off', value: 'off' })).addStringOption(reasonOpt), async i => {
    await i.deferReply();
    const n = await lockdown(i.guild, i.options.getString('mode') === 'on', i.options.getString('reason') || `lockdown by ${i.user.tag}`);
    ok(i, `${i.options.getString('mode') === 'on' ? '🔒 Locked' : '🔓 Unlocked'} **${n}** channels.`);
  });
  B.slash(new S().setName('nick').setDescription('Change or reset someone\'s nickname').setDefaultMemberPermissions(P.ManageNicknames)
    .addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)).addStringOption(o => o.setName('nickname').setDescription('Empty = reset').setMaxLength(32)), async i => {
    const m = i.options.getMember('user'); if (!m) return fail(i, 'They aren\'t in this server.');
    if (m.id !== i.user.id) { const bad = hierarchy(i.member, m, i.guild.members.me); if (bad) return fail(i, bad); }
    await m.setNickname(i.options.getString('nickname') || null); ok(i, 'Nickname updated.');
  });
  B.slash(new S().setName('decancer').setDescription('Fix a nickname full of weird symbols').setDefaultMemberPermissions(P.ManageNicknames)
    .addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)), async i => {
    const m = i.options.getMember('user'); if (!m) return fail(i, 'They aren\'t in this server.');
    const clean = m.displayName.normalize('NFKD').replace(/[^\x20-\x7E]/g, '').trim() || 'renamed user';
    await m.setNickname(clean.slice(0, 32)); ok(i, `Renamed to **${clean.slice(0, 32)}**.`);
  });
  B.slash(new S().setName('role').setDescription('Give or take roles').setDefaultMemberPermissions(P.ManageRoles)
    .addSubcommand(s => s.setName('add').setDescription('Give a role').addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)).addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true)))
    .addSubcommand(s => s.setName('remove').setDescription('Take a role').addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)).addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true)))
    .addSubcommand(s => s.setName('all').setDescription('Give a role to everyone (or all humans / bots)').addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true)).addStringOption(o => o.setName('who').setDescription('Who gets it').addChoices({ name: 'everyone', value: 'all' }, { name: 'humans', value: 'humans' }, { name: 'bots', value: 'bots' })))
    .addSubcommand(s => s.setName('removeall').setDescription('Take a role from everyone who has it').addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true)))
    .addSubcommand(s => s.setName('members').setDescription('Who has this role').addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true))), async i => {
    const sub = i.options.getSubcommand(), role = i.options.getRole('role');
    if (sub !== 'members' && role.position >= i.guild.members.me.roles.highest.position) return fail(i, 'That role is above mine.');
    if (sub !== 'members' && i.member.id !== i.guild.ownerId && role.position >= i.member.roles.highest.position) return fail(i, 'That role is at or above your highest role.');
    if (sub === 'add' || sub === 'remove') {
      const m = i.options.getMember('user'); if (!m) return fail(i, 'They aren\'t in this server.');
      sub === 'add' ? await m.roles.add(role) : await m.roles.remove(role);
      return ok(i, `${sub === 'add' ? 'Gave' : 'Took'} ${role} ${sub === 'add' ? 'to' : 'from'} ${m}.`);
    }
    if (sub === 'members') { await i.guild.members.fetch(); const list = role.members.map(m => m.user.tag); return say(i, embed(cut(list.join(', ') || 'nobody', 4000), { title: `${role.name} · ${list.length}` }), { ephemeral: true }); }
    await i.deferReply();
    const all = await i.guild.members.fetch(), who = i.options.getString('who') || 'all';
    const targets = [...all.values()].filter(m => sub === 'removeall' ? m.roles.cache.has(role.id) : !m.roles.cache.has(role.id) && (who === 'all' || (who === 'bots') === m.user.bot));
    let n = 0;
    for (const c of chunk(targets, 5)) { await Promise.all(c.map(m => (sub === 'removeall' ? m.roles.remove(role) : m.roles.add(role)).then(() => n++).catch(() => { }))); }
    ok(i, `${sub === 'removeall' ? 'Removed' : 'Gave'} ${role} ${sub === 'removeall' ? 'from' : 'to'} **${n}** members.`);
  });

  // a stopwatch that ends temporary bans
  B.every(60e3, async () => {
    const due = db.all('SELECT * FROM cases WHERE type = \'tempban\' AND active = 1 AND until IS NOT NULL AND until < ?', Date.now());
    for (const c of due) {
      const g = B.client.guilds.cache.get(c.guild);
      db.run('UPDATE cases SET active = 0 WHERE id = ?', c.id);
      if (!g) continue;
      await g.bans.remove(c.user, 'temporary ban ended').catch(() => { });
      addCase(g, 'unban', c.user, B.client.user.id, `Temporary ban from case #${c.num} ended`);
    }
  }, 'tempbans');

  B.cmd('ban', 'ban <guildId> <userId> [reason] — ban someone from a server', async ([g, u, ...r]) => {
    const guild = B.client.guilds.cache.get(g); if (!guild) return 'No such server.';
    await guild.bans.create(u, { reason: r.join(' ') || 'from the bear terminal' }); addCase(guild, 'ban', u, B.client.user.id, r.join(' ') || 'from the bear terminal'); return `banned ${u} in ${guild.name}`;
  });
  B.cmd('cases', 'cases <guildId> — the latest moderation cases', async ([g]) => db.all('SELECT num, type, user, mod, reason, at FROM cases WHERE guild = ? ORDER BY num DESC LIMIT 20', g).map(r => `#${r.num} ${r.type} ${r.user} by ${r.mod} ${new Date(r.at).toISOString().slice(0, 16)} ${r.reason || ''}`).join('\n') || 'no cases');
}

export async function lockdown(guild, on, why) {
  let n = 0;
  for (const ch of guild.channels.cache.values()) {
    if (![ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum].includes(ch.type)) continue;
    if (!ch.permissionsFor(guild.roles.everyone).has(P.ViewChannel)) continue;
    try { await ch.permissionOverwrites.edit(guild.roles.everyone, { SendMessages: on ? false : null, SendMessagesInThreads: on ? false : null, CreatePublicThreads: on ? false : null }, { reason: why }); n++; } catch { }
  }
  return n;
}
export { ICON };
