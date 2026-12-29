// Levels: XP for chatting (once a minute) and for time in voice, level-up messages, role rewards, rank + leaderboard.
import { levelCard, rankCard, boxed, nameOf } from '../cards.js';
import { bar } from '../icons.js';
import { glowing } from '../box.js';
import { SlashCommandBuilder as S, PermissionFlagsBits as P, ChannelType } from 'discord.js';
import { B } from '../bear.js';
import { db, settings, update, DAY } from '../db.js';
import { log } from '../log.js';
import { embed, ok, fail, say, fill, num, rand, pick, dur, COLOR, giveable } from '../util.js';

export const need = lvl => 5 * lvl * lvl + 50 * lvl + 100; // XP from one level to the next
const TOP = 1000, MAXXP = 1e10; // more than anyone can reach; keeps a wrong setting from making this endless
export function levelOf(xp) { xp = Math.min(MAXXP, Math.max(0, +xp || 0)); let l = 0; while (l < TOP && xp >= need(l)) { xp -= need(l); l++; } return { level: l, into: xp, next: need(l) }; }
const row = (g, u) => db.get('SELECT * FROM levels WHERE guild = ? AND user = ?', g, u) || { xp: 0, level: 0, msgs: 0, last: 0, voice: 0 };

/** the level somebody has here */
export const levelHere = (guild, user) => levelOf(row(guild, user).xp).level;

// (1.10.1) The level roles somebody should have. Used when they level up, and when a level is given by hand (/levels set, givexp, the
// dashboard): that only wrote the number before, so the role came with the next level-up or never.
// down: also take the roles of levels they no longer have (only when somebody changed the level on purpose)
export async function syncRoles(member, level, { down = false } = {}) {
  const g = member.guild, s = settings(g).levels, all = Object.entries(s.rewards || {}).map(([l, role]) => [+l, role]).sort((a, b) => a[0] - b[0]).filter(([, r]) => g.roles.cache.has(r));
  const earned = all.filter(([l]) => l <= level).map(([, r]) => r), keep = new Set(s.stack ? earned : earned.slice(-1)), out = { any: all.length > 0, added: [], removed: [], failed: [] };
  const drop = new Set([...(s.stack ? [] : earned), ...(down ? all.filter(([l]) => l > level).map(([, r]) => r) : [])].filter(r => !keep.has(r)));
  const go = async (r, add) => { try { await member.roles[add ? 'add' : 'remove'](r, 'level reward'); out[add ? 'added' : 'removed'].push(r); } catch (e) { out.failed.push(r); log.warn(`[levels] ${g.name}: couldn't ${add ? 'give' : 'take'} @${g.roles.cache.get(r)?.name}: ${e.message}`); } };
  for (const r of keep) if (!member.roles.cache.has(r)) await go(r, true);
  for (const r of drop) if (member.roles.cache.has(r)) await go(r, false);
  return out;
}

// kind: "text" = a message that counted (starts the waiting time), "voice" = a minute in a voice channel. (1.1) Voice no longer
// counts as a message and no longer uses up the waiting time for messages.
async function giveXp(member, amount, channel, kind) {
  const g = member.guild, s = settings(g).levels, day = new Date().getDay();
  const bonus = Math.max(1, ...Object.entries(s.roleBonus || {}).filter(([r]) => member.roles.cache.has(r)).map(([, x]) => +x || 1));
  const got = Math.round(Math.min(1e6, amount * (s.multiplier ?? 1) * bonus * (s.weekend && (day === 0 || day === 6) ? 2 : 1)) || 0);
  const r = row(g.id, member.id), xp = Math.min(MAXXP, r.xp + got), { level } = levelOf(xp), text = kind === 'text';
  db.run('INSERT INTO levels (guild, user, xp, level, msgs, last, voice) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (guild, user) DO UPDATE SET xp = excluded.xp, level = excluded.level, msgs = msgs + excluded.msgs, voice = voice + excluded.voice, last = CASE WHEN excluded.last > 0 THEN excluded.last ELSE last END', g.id, member.id, xp, level, text ? 1 : 0, text ? Date.now() : 0, text ? 0 : 1);
  if (got > 0) db.run('INSERT INTO xpday (guild, user, day, xp) VALUES (?, ?, ?, ?) ON CONFLICT (guild, user, day) DO UPDATE SET xp = xp + excluded.xp', g.id, member.id, DAY(), got);
  if (level <= r.level) { if (text) await healRoles(member, level); return; }
  await syncRoles(member, level); await levelUp(member, r.level, level, channel);
}

// what a level role lets people do that they couldn't before, in plain words
const PERKS = [['Stream', 'screen share'], ['SendVoiceMessages', 'voice messages'], ['AttachFiles', 'pictures in every chat'], ['UseSoundboard', 'the soundboard'], ['SendPolls', 'polls'], ['CreateGuildExpressions', 'adding emotes and sounds'], ['CreateEvents', 'making events'], ['CreateInstantInvite', 'inviting friends'], ['SetVoiceChannelStatus', 'the text under a voice channel'], ['CreatePublicThreads', 'threads'], ['UseExternalEmojis', 'emotes from other servers']];
export function perks(g, role, level) {
  const s = settings(g), r = g.roles.cache.get(role), before = [g.roles.everyone || g.roles.cache.get(g.id), g.roles.cache.get(s.verify?.role), ...Object.entries(s.levels.rewards).filter(([l]) => +l < level).map(([, x]) => g.roles.cache.get(x))].filter(Boolean);
  return r?.permissions ? PERKS.filter(([p]) => r.permissions.has(P[p]) && !before.some(b => b.permissions?.has(P[p]))).map(([, w]) => w) : [];
}
const PLAIN = '{user} is now level **{level}** 🍪', LINES = [PLAIN, '{user} just hit level **{level}** ☕', 'level **{level}** for {user} 🧸', '{user} leveled up! **{level}** now 💗', 'fresh out of the oven: {user} is level **{level}** 🍪'];
/** the message in the chat. Every fifth level and every new role get the moving picture and say what's new */
export async function levelUp(member, from, level, channel) {
  const g = member.guild, s = settings(g).levels; if (!s.announce || level <= from) return false;
  const target = s.channel ? g.channels.cache.get(s.channel) : channel; if (!target?.isTextBased?.()) return false;
  const got = Object.entries(s.rewards).map(([l, x]) => [+l, x]).filter(([l, x]) => l > from && l <= level && g.roles.cache.has(x)).sort((a, b) => a[0] - b[0]).at(-1), role = got?.[1], news = role ? perks(g, role, got[0]) : [];
  const words = fill(s.message === PLAIN ? pick(LINES) : s.message, member, { level }) + (role ? `\n**new role** · <@&${role}>${news.length ? `\n**you can now use** · ${news.join(', ')}` : ''}` : '');
  if (s.image && (level % 5 === 0 || role)) { const file = await levelCard(member.user, nameOf(member.user, member), level); if (file && await target.send(boxed(words, file, { users: [member.id] })).then(() => true, () => false)) return true; }
  return target.send({ content: words, allowedMentions: { users: [member.id], roles: [] } }).then(() => true, () => false);
}
// somebody who writes and misses the role of their level gets it. At most once an hour each, so a role bear can't give doesn't fill the log.
const healed = new Map();
async function healRoles(member, level) {
  const k = member.guild.id + ':' + member.id; if (Date.now() - (healed.get(k) || 0) < 3600e3) return;
  if (healed.size > 5000) healed.clear(); healed.set(k, Date.now()); await syncRoles(member, level);
}
/** what to say about the roles after a level was changed by hand */
export function rolesSay(r) {
  const n = l => l.map(x => `<@&${x}>`).join(', ');
  if (!r) return ''; if (!r.any) return '\nNo level roles are connected yet: `/levels connect` does it.';
  return `${r.added.length ? `\nGot ${n(r.added)}.` : ''}${r.removed.length ? `\nLost ${n(r.removed)}.` : ''}${r.failed.length ? `\n⚠️ I couldn't change ${n(r.failed)}. My role has to be above it, and I need Manage Roles.` : ''}`;
}

export const weekTop = (g, n) => db.all('SELECT user, SUM(xp) AS v FROM xpday WHERE guild = ? AND day > ? GROUP BY user ORDER BY v DESC LIMIT ?', g, new Date(Date.now() - 7 * 86400e3).toISOString().slice(0, 10), n);
export function resetLevels(g, u) { for (const t of ['levels', 'xpday']) u ? db.run(`DELETE FROM ${t} WHERE guild = ? AND user = ?`, g, u) : db.run(`DELETE FROM ${t} WHERE guild = ?`, g); }
export function setLevel(g, u, { level, xp }) {
  if (level != null) { level = Math.max(0, Math.min(TOP, Math.floor(level) || 0)); xp = 0; for (let k = 0; k < level; k++) xp += need(k); }
  xp = Math.min(MAXXP, Math.max(0, Math.round(xp) || 0)); const l = levelOf(xp).level;
  db.run('INSERT INTO levels (guild, user, xp, level) VALUES (?, ?, ?, ?) ON CONFLICT (guild, user) DO UPDATE SET xp = excluded.xp, level = excluded.level', g, u, xp, l);
  return { xp, level: l };
}
// people who already have a level role (from MEE6 or another bot, which count the same way) get at least that level
export async function liftLevels(g) {
  await g.members.fetch().catch(() => { }); const list = Object.entries(settings(g).levels.rewards).map(([l, r]) => [+l, r]), was = [];
  for (const m of g.members.cache.values()) { if (m.user.bot) continue; const top = Math.max(0, ...list.filter(([, r]) => m.roles.cache.has(r)).map(([l]) => l)); if (!top) continue; const r = row(g.id, m.id); if (levelOf(r.xp).level >= top) continue; was.push([m.id, r.xp]); setLevel(g.id, m.id, { level: top }); }
  return { was, n: was.length };
}
// "lvl50", "Level 10", "lv. 5" → [50, 10, 5]
export function levelRoles(g) { const out = new Map(); for (const r of g.roles.cache.values()) { const m = !r.managed && r.name.normalize('NFKC').match(/(?:^|[^a-z])(?:lvl|lv|level|stufe|n[ií]vel)\s*[.:·|-]?\s*(\d{1,3})(?!\d)/i); if (m && +m[1] >= 1 && +m[1] <= 500 && !out.has(+m[1])) out.set(+m[1], r); } return [...out].sort((a, b) => a[0] - b[0]); }
export function register() {
  B.on('messageCreate', async m => {
    if (!m.guild || m.author.bot || !m.member) return;
    const s = settings(m.guild).levels; if (!s.enabled) return;
    if (s.ignoreChannels.includes(m.channelId) || s.ignoreRoles.some(r => m.member.roles.cache.has(r))) return;
    const r = row(m.guild.id, m.author.id);
    if (Date.now() - r.last < Math.max(5, s.cooldown) * 1000) { db.run('UPDATE levels SET msgs = msgs + 1 WHERE guild = ? AND user = ?', m.guild.id, m.author.id); return; }
    await giveXp(m.member, rand(Math.min(s.textMin, s.textMax), Math.max(s.textMin, s.textMax)), m.channel, 'text');
  });
  // voice: XP every minute for people who aren't alone, muted-and-deafened, or AFK
  B.every(60e3, async () => {
    for (const g of B.client.guilds.cache.values()) {
      const s = settings(g).levels; if (!s.enabled || !s.voiceXp) continue;
      for (const st of g.voiceStates.cache.values()) {
        if (!st.channel || st.member?.user.bot || st.selfDeaf || st.serverDeaf || st.channelId === g.afkChannelId) continue;
        if (!st.member || st.channel.members.filter(x => !x.user.bot).size < 2) continue;
        if (s.ignoreChannels.includes(st.channelId) || s.ignoreRoles.some(r => st.member.roles.cache.has(r))) continue;
        db.run('INSERT INTO stats (guild, day, voice) VALUES (?, ?, 1) ON CONFLICT (guild, day) DO UPDATE SET voice = voice + 1', g.id, DAY());
        await giveXp(st.member, s.voicePerMinute, st.channel, 'voice'); // level-ups show in the voice channel's own chat
      }
    }
  }, 'voice xp');
  B.every(12 * 3600e3, () => db.run('DELETE FROM xpday WHERE day < ?', new Date(Date.now() - 40 * 86400e3).toISOString().slice(0, 10)), 'old xp days');

  // the next role on the way, with what it brings
  const nextRole = (g, level) => { const x = Object.entries(settings(g).levels.rewards).map(([l, r]) => [+l, r]).filter(([l, r]) => l > level && g.roles.cache.has(r)).sort((a, b) => a[0] - b[0])[0]; if (!x) return ''; const p = perks(g, x[1], x[0]); return `\n-# next role at level ${x[0]}: ${g.roles.cache.get(x[1]).name}${p.length ? ` (${p.slice(0, 3).join(', ')})` : ''}`; };
  B.slash(new S().setName('rank').setDescription('Your level (or someone else\'s)').addUserOption(o => o.setName('user').setDescription('Who')), async i => {
    const u = i.options.getUser('user') || i.user, r = row(i.guild.id, u.id), l = levelOf(r.xp);
    const pos = db.get('SELECT COUNT(*) + 1 AS n FROM levels WHERE guild = ? AND xp > ?', i.guild.id, r.xp).n;
    const file = await i.deferReply().then(() => rankCard(u, nameOf(u, i.options.getMember?.('user') || (u.id === i.user.id ? i.member : null)), { level: l.level, place: pos, part: l.into / l.next, xp: `${num(l.into)} / ${num(l.next)} XP` }));
    if (file) return i.editReply(boxed(`**${num(r.xp)}** XP in total · **${num(r.msgs)}** messages · **${dur((r.voice || 0) * 60e3)}** in voice${nextRole(i.guild, l.level)}`, file));
    say(i, glowing(embed(`### Level ${l.level} · #${pos}\n${bar(l.into / l.next)}\n-# ${num(l.into)} / ${num(l.next)} XP to level ${l.level + 1}\n**${num(r.xp)}** XP in total · **${num(r.msgs)}** messages · **${dur((r.voice || 0) * 60e3)}** in voice${nextRole(i.guild, l.level)}`, { author: { name: u.globalName || u.username, iconURL: u.displayAvatarURL({ size: 128 }) }, color: COLOR.pink }), u.displayAvatarURL({ extension: 'png', forceStatic: true, size: 1024 })));
  });
  B.slash(new S().setName('leaderboard').setDescription('Top members').addStringOption(o => o.setName('by').setDescription('Sort by').addChoices({ name: 'levels', value: 'xp' }, { name: 'cookies (economy)', value: 'money' }, { name: 'messages', value: 'msgs' }, { name: 'time in voice', value: 'voice' }, { name: 'XP this week', value: 'week' }, { name: 'invites', value: 'invites' })), async i => {
    const by = i.options.getString('by') || 'xp';
    let rows;
    if (by === 'week') rows = weekTop(i.guild.id, 10);
    else if (by === 'money') rows = db.all('SELECT user, wallet + bank AS v FROM econ WHERE guild = ? ORDER BY v DESC LIMIT 10', i.guild.id);
    else if (by === 'invites') rows = db.all('SELECT inviter AS user, COUNT(*) AS v FROM invites WHERE guild = ? AND inviter IS NOT NULL GROUP BY inviter ORDER BY v DESC LIMIT 10', i.guild.id);
    else rows = db.all(`SELECT user, ${by} AS v, level FROM levels WHERE guild = ? ORDER BY ${by} DESC LIMIT 10`, i.guild.id);
    const medal = ['🥇', '🥈', '🥉'], cur = settings(i.guild).economy.currency;
    say(i, embed(rows.map((r, k) => `${medal[k] || `\`${k + 1}.\``} <@${r.user}> · ${by === 'xp' ? `level ${r.level} (${num(r.v)} XP)` : by === 'money' ? `${num(r.v)} ${cur}` : by === 'invites' ? `${r.v} invites` : by === 'voice' ? dur(r.v * 60e3) : by === 'week' ? `${num(r.v)} XP` : `${num(r.v)} messages`}`).join('\n') || 'Nobody yet.', { title: `🏆 ${i.guild.name}` }));
  });
  B.slash(new S().setName('levels').setDescription('Level settings').setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand(s => s.setName('toggle').setDescription('Levels on or off').addBooleanOption(o => o.setName('on').setDescription('On').setRequired(true)))
    .addSubcommand(s => s.setName('channel').setDescription('Where level-ups are announced (empty = same channel)').addChannelOption(o => o.setName('channel').setDescription('Channel').addChannelTypes(ChannelType.GuildText)))
    .addSubcommand(s => s.setName('message').setDescription('Level-up message ({user} {level})').addStringOption(o => o.setName('text').setDescription('Text').setRequired(true).setMaxLength(500)))
    .addSubcommand(s => s.setName('announce').setDescription('Announce level-ups at all').addBooleanOption(o => o.setName('on').setDescription('On').setRequired(true)))
    .addSubcommand(s => s.setName('reward').setDescription('Give a role at a level').addIntegerOption(o => o.setName('level').setDescription('Level').setRequired(true).setMinValue(1).setMaxValue(500)).addRoleOption(o => o.setName('role').setDescription('Role (empty = remove the reward)')))
    .addSubcommand(s => s.setName('rewards').setDescription('List role rewards'))
    .addSubcommand(s => s.setName('connect').setDescription('Use the level roles you already have (like "lvl 10"), and give people the level of their role'))
    .addSubcommand(s => s.setName('multiplier').setDescription('XP multiplier (e.g. 2 for double XP)').addNumberOption(o => o.setName('x').setDescription('Multiplier').setRequired(true).setMinValue(0).setMaxValue(10)))
    .addSubcommand(s => s.setName('voice').setDescription('XP for time in voice channels').addBooleanOption(o => o.setName('on').setDescription('On').setRequired(true)).addIntegerOption(o => o.setName('per_minute').setDescription('XP per minute (normally 10)').setMinValue(1).setMaxValue(100)))
    .addSubcommand(s => s.setName('weekend').setDescription('Double XP on Saturdays and Sundays').addBooleanOption(o => o.setName('on').setDescription('On').setRequired(true)))
    .addSubcommand(s => s.setName('bonus').setDescription('More XP for a role, e.g. boosters').addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true)).addNumberOption(o => o.setName('x').setDescription('e.g. 1.5 (1 = off)').setRequired(true).setMinValue(1).setMaxValue(5)))
    .addSubcommand(s => s.setName('ignore').setDescription('No XP in a channel').addChannelOption(o => o.setName('channel').setDescription('Channel').setRequired(true)))
    .addSubcommand(s => s.setName('set').setDescription('Set someone\'s level').addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)).addIntegerOption(o => o.setName('level').setDescription('Level').setRequired(true).setMinValue(0).setMaxValue(1000)))
    .addSubcommand(s => s.setName('givexp').setDescription('Give or take XP').addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)).addIntegerOption(o => o.setName('xp').setDescription('Amount (negative takes)').setRequired(true)))
    .addSubcommand(s => s.setName('reset').setDescription('Reset someone (or everyone)').addUserOption(o => o.setName('user').setDescription('Empty = EVERYONE'))), async i => {
    const sub = i.options.getSubcommand();
    const set = (fn, msg) => { update(i.guild, s => fn(s.levels)); return ok(i, msg); };
    if (sub === 'toggle') return set(l => { l.enabled = i.options.getBoolean('on'); }, `Levels are ${i.options.getBoolean('on') ? 'on' : 'off'}.`);
    if (sub === 'channel') return set(l => { l.channel = i.options.getChannel('channel')?.id || null; }, i.options.getChannel('channel') ? `Level-ups go to ${i.options.getChannel('channel')}.` : 'Level-ups show where people chat.');
    if (sub === 'message') return set(l => { l.message = i.options.getString('text'); }, `Level-up message: ${fill(i.options.getString('text'), i.member, { level: 5 })}`);
    if (sub === 'voice') return set(l => { l.voiceXp = i.options.getBoolean('on'); l.voicePerMinute = i.options.getInteger('per_minute') || l.voicePerMinute; }, `Voice XP is ${i.options.getBoolean('on') ? `on: **${i.options.getInteger('per_minute') || settings(i.guild).levels.voicePerMinute}** a minute, when at least two people are in the channel` : 'off'}.`);
    if (sub === 'weekend') return set(l => { l.weekend = i.options.getBoolean('on'); }, `Double XP weekends are ${i.options.getBoolean('on') ? 'on' : 'off'}.`);
    if (sub === 'bonus') { const r = i.options.getRole('role'), x = i.options.getNumber('x'); return set(l => { if (x > 1) l.roleBonus[r.id] = x; else delete l.roleBonus[r.id]; }, x > 1 ? `${r} gets **×${x}** XP.` : `${r} gets normal XP again.`); }
    if (sub === 'announce') return set(l => { l.announce = i.options.getBoolean('on'); }, `Level-up messages ${i.options.getBoolean('on') ? 'on' : 'off'}.`);
    if (sub === 'multiplier') return set(l => { l.multiplier = i.options.getNumber('x'); }, `XP ×${i.options.getNumber('x')}.`);
    if (sub === 'ignore') return set(l => { const c = i.options.getChannel('channel').id; l.ignoreChannels = l.ignoreChannels.includes(c) ? l.ignoreChannels.filter(x => x !== c) : [...l.ignoreChannels, c]; }, `Toggled XP in ${i.options.getChannel('channel')}.`);
    if (sub === 'reward') { const r = i.options.getRole('role'), lv = i.options.getInteger('level'); const no = r && giveable(i.member, r); if (no) return fail(i, `${no}.`); return set(l => { if (r) l.rewards[lv] = r.id; else delete l.rewards[lv]; }, r ? `Level ${lv} → ${r}.` : `Removed the level ${lv} reward.`); }
    if (sub === 'connect') {
      const all = levelRoles(i.guild); if (!all.length) return fail(i, 'I see no roles with a level in their name, like "lvl 10". Use `/levels reward` for each one.');
      await i.deferReply(); const no = [], yes = all.filter(([, r]) => { const w = giveable(i.member, r); if (w) no.push(`${r}: ${w}`); return !w; });
      update(i.guild, s => { s.levels.enabled = true; for (const [l, r] of yes) s.levels.rewards[l] = r.id; }); const { n } = await liftLevels(i.guild);
      return say(i, embed(`${yes.map(([l, r]) => `level **${l}** → ${r}`).join('\n') || 'None could be connected.'}\n\n**${n}** ${n === 1 ? 'person' : 'people'} got the level of the role they already had.${no.length ? `\n\n**not possible**\n${no.join('\n')}` : ''}`, { title: '⭐ level roles connected' }));
    }
    if (sub === 'rewards') { const s = settings(i.guild).levels; return say(i, Object.entries(s.rewards).sort((a, b) => a[0] - b[0]).map(([l, r]) => `level **${l}** → <@&${r}>`).join('\n') || 'No rewards yet.', { ephemeral: true }); }
    if (sub === 'set' || sub === 'givexp') {
      const u = i.options.getUser('user'), r = row(i.guild.id, u.id);
      const n = setLevel(i.guild.id, u.id, sub === 'set' ? { level: i.options.getInteger('level') } : { xp: r.xp + i.options.getInteger('xp') });
      if (!i.deferred && !i.replied) await i.deferReply(); const m = u.bot ? null : await i.guild.members.fetch(u.id).catch(() => null);
      return ok(i, `${u} is now level ${n.level} (${num(n.xp)} XP).${m ? rolesSay(await syncRoles(m, n.level, { down: true })) : ''}${m && n.level > levelOf(r.xp).level && await levelUp(m, levelOf(r.xp).level, n.level, i.channel) ? `\nThe level-up message is ${settings(i.guild).levels.channel ? `in <#${settings(i.guild).levels.channel}>` : 'here'}.` : ''}`);
    }
    if (sub === 'reset') { const u = i.options.getUser('user'); resetLevels(i.guild.id, u?.id); return ok(i, u ? `Reset ${u}.` : 'Reset everyone\'s levels.'); }
  });
}
