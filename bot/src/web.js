// What the dashboard on bear.cukees.com can do in a server. Every request comes in as { g: server, op: what, … } together with the
// person who is logged in there. Their rights are looked up in Discord again each time: the dashboard never decides what's allowed.
import { protect, setProtect } from './modules/protect.js';
import { PermissionFlagsBits as P, ChannelType } from 'discord.js';
import { B } from './bear.js';
import { db, settings, saveSettings, DEFAULTS, DAY, J } from './db.js';
import { isOwner } from './config.js';
import { log } from './log.js';
import { hierarchy, giveable, parseTime, dur, cut, embed } from './util.js';
import { addCase, warnEscalate, lockdown } from './modules/moderation.js';
import { all as ownSongs, remove as dropSong } from './modules/guess-songs.js';
import { levelOf, setLevel, syncRoles, levelUp, perks, resetLevels, weekTop } from './modules/levels.js';
import { startGiveaway, endGiveaway, answerSuggestion } from './modules/community.js';
import { postVerify } from './modules/welcome.js';
import { postTicketPanel } from './modules/tickets.js';
import { postApply, decide, addFeed, checkFeed, addCounter, dropCounters } from './modules/extras.js';

const bad = m => { throw new Error(m); };
const TEXT = [ChannelType.GuildText, ChannelType.GuildAnnouncement];
const id = v => /^\d{15,22}$/.test(String(v || '')) ? String(v) : bad('that ID isn\'t right');
const str = (v, max, what = 'text') => { v = String(v ?? '').trim(); if (!v) bad(`the ${what} is empty`); if (v.length > max) bad(`the ${what} is too long (max ${max})`); return v; };

/* ---------------- settings: only what exists, same kind of value, no roles above your own ---------------- */
const GIVES = /^(autoroles|botRoles|modRoles|persistRoles|verify\.(role|removeRole)|levels\.rewards|birthdays\.role|apply\.role)/;
const rolesIn = v => (JSON.stringify(v ?? null).match(/\d{15,22}/g) || []);
function mayGive(guild, actor, path, value, old) {
  if (!GIVES.test(path)) return; const had = new Set(rolesIn(old));
  for (const r of rolesIn(value)) {
    const role = guild.roles.cache.get(r); if (!role || had.has(r)) continue;
    const no = path.startsWith('modRoles') ? !isOwner(actor.id) && guild.ownerId !== actor.id && role.position >= actor.roles.highest.position && `@${role.name} is as high as your own role or higher` : giveable(actor, role); if (no) bad(no);
  }
}
const id2 = v => { const n = +v; return Number.isSafeInteger(n) && n > 0 ? n : bad('which one?'); };
const plain = v => !!v && typeof v === 'object' && !Array.isArray(v), kind = v => Array.isArray(v) ? 'list' : typeof v;
const MAPS = { // settings with free keys: what a key and a value may be
  'levels.rewards': [k => /^\d{1,3}$/.test(k) && +k >= 1 && +k <= 500, v => /^\d{15,22}$/.test(v)], 'levels.roleBonus': [k => /^\d{15,22}$/.test(k), v => typeof v === 'number' && v >= 1 && v <= 5],
  warnActions: [k => /^\d{1,2}$/.test(k) && +k >= 1, v => /^(none|kick|ban|timeout:\d{1,5})$/.test(v)], autoReact: [k => /^\d{15,22}$/.test(k), v => Array.isArray(v) && v.length <= 10 && v.every(x => typeof x === 'string' && x.length <= 80)],
};
const MAX = { 'levels.multiplier': 10, 'levels.textMin': 1000, 'levels.textMax': 1000, 'levels.voicePerMinute': 1000 };
export function setSafe(guild, actor, s, path, value) {
  const keys = String(path).split('.'), no = () => bad(`no setting "${path}"`); if (keys.some(k => ['__proto__', 'constructor', 'prototype'].includes(k))) no();
  if (/^(persistRoles|counters)(\.|$)/.test(path)) bad(`"${path}" can't be changed here`);
  let o = s, d = DEFAULTS; const parent = keys.slice(0, -1).join('.'), last = keys.at(-1);
  if (MAPS[parent]) { const map = parent.split('.').reduce((a, k) => a?.[k], s) || {}; return setSafe(guild, actor, s, parent, { ...map, [last]: value }); } // one entry of a map
  for (const k of keys.slice(0, -1)) { if (!plain(d) || !Object.hasOwn(d, k) || !plain(o[k])) no(); o = o[k]; d = d[k]; }
  if (!plain(d) || !Object.hasOwn(d, last)) no(); const def = d[last], old = o[last];
  if (MAPS[path]) {
    if (!plain(value) || Object.keys(value).length > 100) bad(`"${path}" isn't right`); const [k, v] = MAPS[path];
    for (const [a, b] of Object.entries(value)) if (!k(a) || !v(b)) bad(`"${path}" can't have ${cut(a, 30)} → ${cut(JSON.stringify(b), 40)}`);
  } else if (plain(def)) { // a whole group: every part goes through the same checks
    if (!plain(value)) bad(`"${path}" isn't right`); for (const [k, v] of Object.entries(value)) setSafe(guild, actor, s, `${path}.${k}`, v); return;
  } else if (def === null) { if (value !== null && !(typeof value === 'string' && value.length <= 100)) bad(`"${path}" needs an ID`); }
  else if (kind(def) !== kind(value) || value === null) bad(`"${path}" needs a ${kind(def)}`);
  if (typeof value === 'number' && !(Number.isFinite(value) && value >= 0 && value <= (MAX[path] ?? 1e9))) bad(`"${path}" needs a number from 0 to ${MAX[path] ?? 1e9}`);
  if (typeof value === 'string' && value.length > 4000) bad(`"${path}" is too long`);
  if (Array.isArray(value) && (value.length > 500 || value.some(x => typeof x !== 'string' || x.length > 500))) bad(`"${path}" isn't right`);
  mayGive(guild, actor, path, value, old); o[last] = value;
}
export const backup = guild => { const s = structuredClone(settings(guild)); delete s.persistRoles; return { bear: 1, server: guild.name, id: guild.id, at: new Date().toISOString(), settings: s, tags: db.all('SELECT name, content FROM tags WHERE guild = ?', guild.id), responders: db.all('SELECT trig, reply, mode FROM responders WHERE guild = ?', guild.id) }; };
export function restore(guild, actor, file) {
  if (file?.bear !== 1 || typeof file.settings !== 'object') bad('That isn\'t a bear backup.');
  const known = v => guild.channels.cache.has(v) || guild.roles.cache.has(v), isId = v => typeof v === 'string' && /^\d{15,22}$/.test(v); let lost = 0;
  // channels and roles that don't exist here (a backup from another server) are left out
  const clean = v => { if (isId(v)) { if (known(v)) return v; lost++; return null; } if (Array.isArray(v)) return v.map(clean).filter(x => x !== null); if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([k]) => { if (isId(k) && !known(k)) { lost++; return false; } return true; }).map(([k, x]) => [k, clean(x)]).filter(([, x], n) => x !== undefined)); return v; };
  const s = structuredClone(settings(guild)), keep = s.counters;
  for (const [k, v] of Object.entries(file.settings)) {
    if (!Object.hasOwn(DEFAULTS, k) || k === 'persistRoles' || k === 'counters') continue; const c = clean(v);
    if (c && typeof c === 'object' && !Array.isArray(c) && !MAPS[k]) { for (const [kk, vv] of Object.entries(c)) if (Object.hasOwn(DEFAULTS[k], kk)) setSafe(guild, actor, s, `${k}.${kk}`, vv); } else setSafe(guild, actor, s, k, c);
  }
  s.counters = keep; saveSettings(guild, s);
  const T = Array.isArray(file.tags) ? file.tags.slice(0, 500) : [], A = Array.isArray(file.responders) ? file.responders.slice(0, 200) : [];
  db.tx(() => {
    for (const t of T) if (t?.name && t?.content) db.run('INSERT INTO tags (guild, name, content, author) VALUES (?, ?, ?, ?) ON CONFLICT (guild, name) DO UPDATE SET content = excluded.content', guild.id, String(t.name).toLowerCase().slice(0, 40), String(t.content).slice(0, 2000), actor.id);
    for (const r of A) if (r?.trig && r?.reply && !db.get('SELECT 1 AS x FROM responders WHERE guild = ? AND trig = ? AND reply = ?', guild.id, String(r.trig), String(r.reply))) db.run('INSERT INTO responders (guild, trig, reply, mode) VALUES (?, ?, ?, ?)', guild.id, String(r.trig).slice(0, 100), String(r.reply).slice(0, 1500), ['contains', 'exact', 'starts', 'word'].includes(r.mode) ? r.mode : 'contains');
  });
  return `Settings loaded, with ${T.length} tags and ${A.length} auto-replies.${lost ? ` ${lost} channels or roles from the backup don't exist here and were left out.` : ''}`;
}

/* ---------------- people ---------------- */
const nameOf = async (guild, u) => { const m = guild.members.cache.get(u); const x = m?.user || B.client.users.cache.get(u) || (users.has(u) ? null : await B.client.users.fetch(u).catch(() => null)); if (x) users.set(u, { id: u, name: m?.displayName || x.globalName || x.username, tag: x.username, avatar: (m || x).displayAvatarURL({ size: 64 }) }); if (users.size > 3000) users.delete(users.keys().next().value); return users.get(u) || { id: u, name: 'someone', tag: u, avatar: '' }; };
const users = new Map();
const names = async (guild, list) => { const out = {}; await Promise.all([...new Set(list.filter(u => /^\d{15,22}$/.test(u || '')))].map(async u => { out[u] = await nameOf(guild, u); })); return out; };
const brief = m => ({ id: m.id, name: m.displayName, tag: m.user.username, avatar: m.displayAvatarURL({ size: 64 }), bot: m.user.bot, joined: m.joinedTimestamp, made: m.user.createdTimestamp, out: m.communicationDisabledUntilTimestamp > Date.now() ? m.communicationDisabledUntilTimestamp : 0 });
const loaded = new Map();
async function allMembers(guild) { if (guild.members.cache.size < guild.memberCount && Date.now() - (loaded.get(guild.id) || 0) > 10 * 60e3) { loaded.set(guild.id, Date.now()); await guild.members.fetch({ time: 20e3 }).catch(() => { }); } return guild.members.cache; }
const channel = (guild, actor, v, perm = P.SendMessages) => { const c = guild.channels.cache.get(id(v)); if (!c || !TEXT.includes(c.type)) bad('choose a text channel'); if (!isOwner(actor.id) && !c.permissionsFor(actor)?.has(P.ViewChannel | perm)) bad(`you can't write in #${c.name}`); if (!c.permissionsFor(guild.members.me)?.has(P.ViewChannel | P.SendMessages | P.EmbedLinks)) bad(`bear can't write in #${c.name}`); return c; };
const link = v => { v = String(v || '').trim(); if (!v) return null; if (!/^https:\/\/[^\s]+$/i.test(v) || v.length > 1000) bad('pictures need a link that starts with https://'); return v; };
function message(guild, actor, q) {
  const all = isOwner(actor.id) || actor.permissions.has(P.MentionEveryone), e = q.embed || {}, out = { content: q.content ? cut(String(q.content), 2000) : '', embeds: [], allowedMentions: { parse: all ? ['users', 'roles', 'everyone'] : ['users'] } };
  if (e.title || e.desc || e.image) out.embeds.push(embed(e.desc || null, { title: e.title || null, color: /^#?[0-9a-f]{6}$/i.test(e.color || '') ? parseInt(e.color.replace('#', ''), 16) : undefined, image: link(e.image), thumb: link(e.thumb), footer: e.footer || null, url: e.title ? link(e.url) : null }));
  if (!out.content && !out.embeds.length) bad('write something first'); return out;
}

/* ---------------- everything the dashboard can ask for ---------------- */
const page = q => Math.max(0, Math.min(1e5, Math.floor(+q.page || 0)));
const PER = 25;
const sees = (actor, c) => isOwner(actor.id) || !!c?.permissionsFor(actor)?.has(P.ViewChannel); // hidden channels stay hidden
// someone who left is fine, but when Discord doesn't answer we must not go on as if they weren't here (their rank couldn't be checked)
const memberOf = (guild, u) => guild.members.fetch(u).catch(e => [10007, 10013].includes(e.code) ? null : bad('Discord didn\'t answer, try again'));
const OPS = {
  async load({ guild, actor }) {
    return { v: 2, channels: guild.channels.cache.filter(c => !c.isThread() && sees(actor, c)).sort((a, b) => a.rawPosition - b.rawPosition).map(c => ({ id: c.id, name: c.name, type: c.type, parent: c.parentId })), roles: guild.roles.cache.filter(r => r.id !== guild.id && !r.managed).sort((a, b) => b.position - a.position).map(r => ({ id: r.id, name: r.name, color: r.hexColor, high: r.position >= guild.members.me.roles.highest.position })), settings: { ...settings(guild), persistRoles: undefined }, defaults: DEFAULTS };
  },
  async overview({ guild }) {
    const g = guild.id, since = new Date(Date.now() - 29 * 86400e3).toISOString().slice(0, 10), n = (q, ...a) => db.get(q, ...a).n;
    const top = weekTop(g, 5), last = db.all('SELECT num, type, user, mod, reason, at FROM cases WHERE guild = ? ORDER BY num DESC LIMIT 6', g);
    return { today: DAY(), members: guild.memberCount, boosts: guild.premiumSubscriptionCount || 0, voice: guild.voiceStates.cache.filter(s => s.channelId && !s.member?.user.bot).size, days: db.all('SELECT day, msgs, joins, leaves, voice, verified, captchafail FROM stats WHERE guild = ? AND day >= ? ORDER BY day', g, since), top, cases: last,
      open: { tickets: n('SELECT COUNT(*) AS n FROM tickets WHERE guild = ? AND closed = 0', g), applications: n('SELECT COUNT(*) AS n FROM applications WHERE guild = ? AND status = \'open\'', g), suggestions: n('SELECT COUNT(*) AS n FROM suggestions WHERE guild = ? AND status = \'open\'', g), giveaways: n('SELECT COUNT(*) AS n FROM giveaways WHERE guild = ? AND ended = 0', g) },
      who: await names(guild, [...top.map(t => t.user), ...last.flatMap(c => [c.user.split(',')[0], c.mod])]) };
  },
  async patch({ guild, actor, q }) {
    const copy = structuredClone(settings(guild)), ch = Object.entries(q.set || {}); if (!ch.length || ch.length > 300) bad('nothing to save');
    for (const [k, v] of ch) { setSafe(guild, actor, copy, k, v); }
    saveSettings(guild, copy); log.info(`[dashboard] ${guild.name}: ${actor.user?.username || actor.id} changed ${cut(ch.map(([k]) => k).join(', '), 200)}`); return { ok: true };
  },
  /* members */
  async members({ guild, q }) {
    const all = await allMembers(guild), t = String(q.q || '').toLowerCase().trim(); let list = [...all.values()];
    if (t) list = list.filter(m => m.id === t || m.user.username.toLowerCase().includes(t) || m.displayName.toLowerCase().includes(t) || (m.user.globalName || '').toLowerCase().includes(t));
    if (q.role) list = list.filter(m => m.roles.cache.has(String(q.role))); if (q.kind === 'bots') list = list.filter(m => m.user.bot); if (q.kind === 'new') list = list.filter(m => Date.now() - m.user.createdTimestamp < 30 * 86400e3); if (q.kind === 'out') list = list.filter(m => m.communicationDisabledUntilTimestamp > Date.now());
    list.sort(q.sort === 'name' ? (a, b) => a.displayName.localeCompare(b.displayName) : (a, b) => b.joinedTimestamp - a.joinedTimestamp);
    return { total: list.length, per: PER, rows: list.slice(page(q) * PER, (page(q) + 1) * PER).map(m => ({ ...brief(m), level: db.get('SELECT level FROM levels WHERE guild = ? AND user = ?', guild.id, m.id)?.level || 0, warns: db.get('SELECT COUNT(*) AS n FROM cases WHERE guild = ? AND user = ? AND type = \'warn\' AND active = 1', guild.id, m.id).n })) };
  },
  async member({ guild, actor, q }) {
    const u = id(q.id), m = await guild.members.fetch(u).catch(() => null), g = guild.id, lv = db.get('SELECT xp, level, msgs, voice FROM levels WHERE guild = ? AND user = ?', g, u), cases = db.all('SELECT num, type, mod, reason, at, until, active FROM cases WHERE guild = ? AND user = ? ORDER BY num DESC LIMIT 30', g, u), notes = isOwner(actor.id) || actor.permissions.has(P.ModerateMembers) ? db.all('SELECT id, text, author, at FROM notes WHERE guild = ? AND user = ? ORDER BY id DESC LIMIT 20', g, u) : [];
    return { ...(m ? brief(m) : { ...(await nameOf(guild, u)), left: true }), roles: m ? m.roles.cache.filter(r => r.id !== g).sort((a, b) => b.position - a.position).map(r => ({ id: r.id, name: r.name, color: r.hexColor })) : [], level: lv ? { ...lv, ...levelOf(lv.xp) } : null, cookies: (e => e ? e.wallet + e.bank : 0)(db.get('SELECT wallet, bank FROM econ WHERE guild = ? AND user = ?', g, u)), inviter: db.get('SELECT inviter FROM invites WHERE guild = ? AND user = ?', g, u)?.inviter || null, cases, notes, who: await names(guild, [...cases.map(c => c.mod), ...notes.map(n => n.author), db.get('SELECT inviter FROM invites WHERE guild = ? AND user = ?', g, u)?.inviter]) };
  },
  async act({ guild, actor, need, q }) {
    const u = id(q.id), why = q.reason ? cut(String(q.reason).trim(), 500) : null, by = `${actor.user?.username || actor.id} (dashboard): ${why || 'no reason'}`, m = await memberOf(guild, u), kind = String(q.kind);
    const perm = { ban: P.BanMembers, kick: P.KickMembers, timeout: P.ModerateMembers, untimeout: P.ModerateMembers, warn: P.ModerateMembers, nick: P.ManageNicknames, roleadd: P.ManageRoles, roledel: P.ManageRoles, note: P.ModerateMembers }[kind]; if (!perm) bad('unknown action'); need(perm);
    if (kind === 'note') { db.run('INSERT INTO notes (guild, user, author, text, at) VALUES (?, ?, ?, ?, ?)', guild.id, u, actor.id, str(q.reason, 1000, 'note'), Date.now()); return { say: 'Note saved.' }; }
    if (!m && kind !== 'ban') bad('they aren\'t in this server');
    if (kind === 'roleadd' || kind === 'roledel') { const r = guild.roles.cache.get(id(q.role)); if (!r) bad('no such role'); if (r.managed || r.position >= guild.members.me.roles.highest.position) bad(`bear can't give @${r.name}`); if (!isOwner(actor.id) && guild.ownerId !== actor.id && r.position >= actor.roles.highest.position) bad(`@${r.name} is as high as your own role or higher`); await m.roles[kind === 'roleadd' ? 'add' : 'remove'](r, by); return { say: `${kind === 'roleadd' ? 'Gave' : 'Took'} @${r.name}.` }; }
    if (m) { const no = hierarchy(actor, m, guild.members.me); if (no) bad(no); }
    const dm = t => settings(guild).dmOnAction && m ? m.send({ embeds: [embed(`${t}${why ? `\nReason: ${why}` : ''}`, { footer: guild.name })] }).catch(() => { }) : null;
    if (kind === 'nick') { await m.setNickname(why ? why.slice(0, 32) : null, by); return { say: 'Nickname changed.' }; }
    if (kind === 'untimeout') { await m.timeout(null, by); return { say: `They can talk again (case #${addCase(guild, 'untimeout', u, actor.id, why)}).` }; }
    if (kind === 'timeout') { const d = parseTime(q.time); if (!d || d > 28 * 86400e3) bad('give a time up to 28 days, like 10m or 2h'); await m.timeout(d, by); dm(`You were timed out in **${guild.name}** for ${dur(d)}.`); return { say: `Timed out for ${dur(d)} (case #${addCase(guild, 'timeout', u, actor.id, why, Date.now() + d)}).` }; }
    if (kind === 'warn') { if (!why) bad('a warning needs a reason'); const n = addCase(guild, 'warn', u, actor.id, why); dm(`You got a warning in **${guild.name}**.`); const auto = await warnEscalate(guild, m, B.client.user.id); return { say: `Warned (case #${n}).${auto ? ` They were automatically ${auto}.` : ''}` }; }
    if (kind === 'kick') { await dm(`You were kicked from **${guild.name}**.`); await m.kick(by); return { say: `Kicked (case #${addCase(guild, 'kick', u, actor.id, why)}).` }; }
    const d = q.time ? parseTime(q.time) : null; if (q.time && !d) bad('give a time like 7d, or leave it empty'); await dm(`You were banned from **${guild.name}**${d ? ` for ${dur(d)}` : ''}.`);
    await guild.bans.create(u, { reason: by, deleteMessageSeconds: q.wipe ? 86400 : 0 }); return { say: `Banned${d ? ` for ${dur(d)}` : ''} (case #${addCase(guild, d ? 'tempban' : 'ban', u, actor.id, why, d ? Date.now() + d : null)}).` };
  },
  /* moderation */
  async cases({ guild, q }) {
    const w = ['guild = ?'], a = [guild.id]; if (q.type) { w.push('type = ?'); a.push(String(q.type)); } if (q.q) { w.push('(user = ? OR reason LIKE ? OR num = ?)'); a.push(String(q.q), `%${q.q}%`, +q.q || -1); }
    const rows = db.all(`SELECT num, type, user, mod, reason, at, until, active FROM cases WHERE ${w.join(' AND ')} ORDER BY num DESC LIMIT ${PER} OFFSET ${page(q) * PER}`, ...a);
    return { total: db.get(`SELECT COUNT(*) AS n FROM cases WHERE ${w.join(' AND ')}`, ...a).n, per: PER, rows, who: await names(guild, rows.flatMap(r => [r.user.split(',')[0], r.mod])) };
  },
  async casereason({ guild, need, q }) { need(P.ModerateMembers); const r = db.run('UPDATE cases SET reason = ? WHERE guild = ? AND num = ?', str(q.reason, 500, 'reason'), guild.id, +q.num); return r.changes ? { say: 'Saved.' } : bad('no such case'); },
  async unwarn({ guild, need, q }) { need(P.ModerateMembers); const r = db.run('UPDATE cases SET active = 0 WHERE guild = ? AND num = ? AND type = \'warn\'', guild.id, +q.num); return r.changes ? { say: 'Warning removed.' } : bad('no such warning'); },
  async bans({ guild, need }) { need(P.BanMembers); const b = await guild.bans.fetch({ limit: 500 }); return { rows: [...b.values()].map(x => ({ id: x.user.id, name: x.user.globalName || x.user.username, tag: x.user.username, avatar: x.user.displayAvatarURL({ size: 64 }), reason: cut(x.reason || '', 200) })) }; },
  async unban({ guild, actor, need, q }) { need(P.BanMembers); const u = id(q.id); await guild.bans.remove(u, `${actor.user?.username || actor.id} (dashboard)`); db.run('UPDATE cases SET active = 0 WHERE guild = ? AND user = ? AND type IN (\'ban\',\'tempban\')', guild.id, u); return { say: `Unbanned (case #${addCase(guild, 'unban', u, actor.id, null)}).` }; },
  async protect({ guild, actor, q }) { // reading is for everyone here, changing only for the owner of the server
    if (q.set) setProtect(guild, actor.id, q.set); const p = protect(guild), may = guild.ownerId === actor.id || isOwner(actor.id); return { ...p, may, who: await names(guild, p.trusted), ...(q.set && { say: 'Saved 🧸' }) };
  },
  async lockdown({ guild, actor, need, q }) { need(P.Administrator); const n = await lockdown(guild, !!q.on, `${actor.user?.username || actor.id} (dashboard)`); return { say: `${q.on ? 'Locked' : 'Unlocked'} ${n} channels.` }; },
  /* levels */
  async levels({ guild, q }) {
    const g = guild.id, by = { xp: 'xp', msgs: 'msgs', voice: 'voice' }[q.sort] || 'xp', rows = q.sort === 'week' ? weekTop(g, PER).map(r => ({ ...db.get('SELECT * FROM levels WHERE guild = ? AND user = ?', g, r.user), week: r.v, user: r.user })) : db.all(`SELECT * FROM levels WHERE guild = ? ORDER BY ${by} DESC LIMIT ${PER} OFFSET ${page(q) * PER}`, g);
    const lr = settings(guild).levels, path = Object.entries(lr.rewards).map(([l, r]) => [+l, guild.roles.cache.get(r)]).filter(([, r]) => r).sort((a, b) => a[0] - b[0]).map(([l, r]) => ({ level: l, name: r.name, color: r.hexColor, people: r.members?.size || 0, perks: perks(guild, r.id, l), high: r.position >= guild.members.me.roles.highest.position }));
    return { path, total: q.sort === 'week' ? rows.length : db.get('SELECT COUNT(*) AS n FROM levels WHERE guild = ?', g).n, per: PER, rows: rows.map(r => ({ user: r.user, xp: r.xp || 0, msgs: r.msgs || 0, voice: r.voice || 0, week: r.week, ...levelOf(r.xp || 0) })), who: await names(guild, rows.map(r => r.user)) };
  },
  async level({ guild, q }) { const n = q.level != null ? Math.floor(+q.level) : null; if (!(n >= 0 && n <= 500)) bad('give a level from 0 to 500'); const was = db.get('SELECT level FROM levels WHERE guild = ? AND user = ?', guild.id, id(q.id))?.level || 0, r = setLevel(guild.id, id(q.id), { level: n }), m = await guild.members.fetch(id(q.id)).catch(() => null), x = m && !m.user.bot ? await syncRoles(m, r.level, { down: true }) : null; if (x) levelUp(m, was, r.level, null).catch(() => { }); return { say: `Level ${r.level} (${r.xp} XP).${x?.failed.length ? ' I couldn\'t change a level role: my role has to be above it.' : ''}` }; },
  async levelreset({ guild, q }) { if (q.all) { if (q.confirm !== guild.name) bad('type the name of the server to confirm'); resetLevels(guild.id); return { say: 'Everyone starts from 0.' }; } resetLevels(guild.id, id(q.id)); return { say: 'Reset.' }; },
  /* posts */
  async post({ guild, actor, need, q }) {
    need(P.ManageMessages); const ch = channel(guild, actor, q.channel), m = message(guild, actor, q);
    if (q.message) { const old = await ch.messages.fetch(id(q.message)).catch(() => null); if (!old || old.author.id !== B.client.user.id) bad('that isn\'t a message from bear in this channel');
      const was = old.embeds[0], e = m.embeds[0]?.data; if (was && e) { if (was.fields?.length) e.fields = was.fields; if (was.url && e.title && !e.url) e.url = was.url; if (was.author) e.author = was.author; } // keep what the form doesn't show
      await old.edit(m); return { say: 'Changed.', url: old.url }; }
    const s = await ch.send(m); return { say: `Sent to #${ch.name}.`, url: s.url };
  },
  async postload({ guild, actor, need, q }) {
    need(P.ManageMessages); const l = String(q.link || '').match(/channels\/(\d+)\/(\d+)\/(\d+)/); if (!l || l[1] !== guild.id) bad('paste a message link from this server'); const ch = channel(guild, actor, l[2]), m = await ch.messages.fetch(l[3]).catch(() => null);
    if (!m || m.author.id !== B.client.user.id) bad('that isn\'t a message from bear'); const e = m.embeds[0]; return { channel: ch.id, message: m.id, content: m.content, embed: e ? { title: e.title, desc: e.description, color: e.hexColor, image: e.image?.url, thumb: e.thumbnail?.url, footer: e.footer?.text, url: e.url } : null };
  },
  async panel({ guild, actor, need, q }) {
    need(P.ManageGuild); const ch = channel(guild, actor, q.channel), t = q.text ? cut(String(q.text), 1500) : null, s = settings(guild);
    if (q.kind === 'verify') { if (!s.verify.role) bad('choose the role people get first, and save'); await postVerify(ch, t); } else if (q.kind === 'ticket') await postTicketPanel(ch, t); else if (q.kind === 'apply') { if (!s.apply.open || !s.apply.channel) bad('open applications and choose a channel first, and save'); await postApply(ch, t); } else bad('unknown panel');
    return { say: `Posted in #${ch.name}.` };
  },
  /* automatic things */
  async auto({ guild }) { const g = guild.id; return { tags: db.all('SELECT name, content, uses FROM tags WHERE guild = ? ORDER BY name', g), responders: db.all('SELECT id, trig, reply, mode FROM responders WHERE guild = ? ORDER BY id', g), scheduled: db.all('SELECT id, channel, text, at, every FROM scheduled WHERE guild = ? ORDER BY at', g), feeds: db.all('SELECT id, channel, url, name, text, errors FROM feeds WHERE guild = ? ORDER BY id', g), counters: settings(guild).counters.map(c => ({ ...c, now: guild.channels.cache.get(c.channel)?.name || null })) }; },
  async tag({ guild, actor, q }) { const n = str(q.name, 40, 'name').toLowerCase(); if (q.del) { db.run('DELETE FROM tags WHERE guild = ? AND name = ?', guild.id, n); return { say: 'Deleted.' }; } db.run('INSERT INTO tags (guild, name, content, author) VALUES (?, ?, ?, ?) ON CONFLICT (guild, name) DO UPDATE SET content = excluded.content', guild.id, n, str(q.content, 2000), actor.id); return { say: `Saved. Use /tag show ${n}` }; },
  async responder({ guild, q }) {
    if (q.del) { db.run('DELETE FROM responders WHERE guild = ? AND id = ?', guild.id, +q.del); return { say: 'Deleted.' }; } const mode = ['contains', 'exact', 'starts', 'word'].includes(q.mode) ? q.mode : 'contains', t = str(q.trig, 100, 'word').toLowerCase(), r = str(q.reply, 1500, 'reply');
    if (q.id) db.run('UPDATE responders SET trig = ?, reply = ?, mode = ? WHERE guild = ? AND id = ?', t, r, mode, guild.id, +q.id); else { if (db.get('SELECT COUNT(*) AS n FROM responders WHERE guild = ?', guild.id).n >= 200) bad('200 is the most'); db.run('INSERT INTO responders (guild, trig, reply, mode) VALUES (?, ?, ?, ?)', guild.id, t, r, mode); } return { say: 'Saved.' };
  },
  async schedule({ guild, actor, q }) {
    if (q.del) { db.run('DELETE FROM scheduled WHERE guild = ? AND id = ?', guild.id, +q.del); return { say: 'Deleted.' }; }
    const ch = channel(guild, actor, q.channel), at = Math.floor(+q.at), every = q.every ? parseTime(q.every) : 0; if (!(at > Date.now() - 60e3 && at < Date.now() + 5 * 366 * 86400e3)) bad('choose a time in the future'); if (q.every && (!every || every < 30 * 60e3)) bad('repeats need at least 30 minutes between them, like 1d or 1w');
    db.run('INSERT INTO scheduled (guild, channel, text, at, every, author) VALUES (?, ?, ?, ?, ?, ?)', guild.id, ch.id, str(q.text, 2000), at, every || 0, actor.id); return { say: 'Scheduled.' };
  },
  async feed({ guild, actor, q }) {
    if (q.text && /<@&\d+>/.test(q.text) && !isOwner(actor.id) && !actor.permissions.has(P.MentionEveryone)) bad('you need the Mention Everyone permission to ping a role');
    if (q.del) { db.run('DELETE FROM feeds WHERE guild = ? AND id = ?', guild.id, +q.del); return { say: 'Removed.' }; }
    if (q.test) { const f = db.get('SELECT * FROM feeds WHERE guild = ? AND id = ?', guild.id, +q.test) || bad('not found'); return await checkFeed(f, true) ? { say: 'Posted the latest one.' } : bad('the feed didn\'t answer'); }
    const f = await addFeed(guild, channel(guild, actor, q.channel).id, str(q.url, 300, 'address'), q.text ? cut(String(q.text), 1000) : null); return { say: `Following ${f.name}. Latest: ${cut(f.latest.title, 80)}` };
  },
  async counter({ guild, need, q }) { need(P.ManageChannels); if (q.del) { await dropCounters(guild, id(q.del)); return { say: 'Removed.' }; } const c = await addCounter(guild, str(q.text, 90)); return { say: `Made "${c.name}".` }; },
  /* community */
  async community({ guild, actor }) {
    const g = guild.id, giveaways = db.all('SELECT message, channel, prize, winners, ends, ended, entrants, picked, level FROM giveaways WHERE guild = ? ORDER BY ended, ends DESC LIMIT 30', g).map(x => ({ ...x, entrants: J(x.entrants, []).length, picked: J(x.picked, []) })), suggestions = db.all('SELECT id, author, text, status, note, up, down FROM suggestions WHERE guild = ? ORDER BY status != \'open\', id DESC LIMIT 40', g).map(x => ({ ...x, up: J(x.up, []).length, down: J(x.down, []).length })), applications = db.all('SELECT id, user, answers, status, by, note, at FROM applications WHERE guild = ? ORDER BY status != \'open\', id DESC LIMIT 40', g).map(x => ({ ...x, answers: J(x.answers, []) })), tickets = db.all('SELECT channel, owner, num, topic, opened, claimed FROM tickets WHERE guild = ? AND closed = 0 ORDER BY num', g).filter(t => sees(actor, guild.channels.cache.get(t.channel)));
    return { guess: ownSongs(g).map(x => ({ id: x.id, title: x.title, artist: x.artist })), giveaways, suggestions, applications, tickets, shop: db.all('SELECT id, name, price, role, description FROM shop WHERE guild = ? ORDER BY price', g), who: await names(guild, [...giveaways.flatMap(x => x.picked), ...suggestions.map(x => x.author), ...applications.flatMap(x => [x.user, x.by]), ...tickets.flatMap(x => [x.owner, x.claimed])]) };
  },
  async guess({ guild, q }) { const s = await dropSong(guild.id, id2(q.del)); return s ? { say: `${s.title} is out of the game.` } : bad('that song is gone already'); },
  async giveaway({ guild, actor, q }) {
    if (q.end || q.reroll) { const g = db.get('SELECT * FROM giveaways WHERE guild = ? AND message = ?', guild.id, id(q.end || q.reroll)) || bad('no such giveaway'); if (q.end && g.ended) bad('it already ended'); if (q.reroll && !g.ended) bad('end it first'); const w = await endGiveaway(g, !!q.reroll); return { say: w.length ? `Picked ${w.length}.` : 'Nobody entered.' }; }
    const ms = parseTime(q.time); if (!ms || ms < 10e3 || ms > 366 * 86400e3) bad('give a time like 1h or 2d'); await startGiveaway(channel(guild, actor, q.channel), { host: actor.id, prize: str(q.prize, 200, 'prize'), winners: Math.max(1, Math.min(20, Math.floor(+q.winners) || 1)), ms, role: q.role ? id(q.role) : null, level: Math.max(0, Math.min(500, Math.floor(+q.level) || 0)) }); return { say: 'Started 🎉' };
  },
  async suggestion({ guild, q }) { const s = db.get('SELECT * FROM suggestions WHERE guild = ? AND id = ?', guild.id, +q.id) || bad('no such suggestion'); if (!['accepted', 'denied', 'considered', 'done', 'open'].includes(q.status)) bad('unknown answer'); await answerSuggestion(guild, s, q.status, q.note ? cut(String(q.note), 500) : null); return { say: `Suggestion #${s.id}: ${q.status}.` }; },
  async application({ guild, actor, q }) { const a = db.get('SELECT * FROM applications WHERE guild = ? AND id = ?', guild.id, +q.id) || bad('no such application'); const extra = await decide(guild, a, !!q.yes, actor.id, q.note ? cut(String(q.note), 500) : null); if (extra === null) bad('this one is already decided'); return { say: `Application #${a.id} ${q.yes ? 'accepted' : 'denied'}.${extra}` }; },
  async shop({ guild, actor, q }) {
    if (q.del) { db.run('DELETE FROM shop WHERE guild = ? AND id = ?', guild.id, +q.del); return { say: 'Removed.' }; } const price = Math.floor(+q.price); if (!(price >= 1 && price <= 1e9)) bad('give a price'); const role = q.role ? id(q.role) : null; mayGive(guild, actor, 'autoroles', role, null);
    db.run('INSERT INTO shop (guild, name, price, role, description) VALUES (?, ?, ?, ?, ?)', guild.id, str(q.name, 80, 'name'), price, role, q.description ? cut(String(q.description), 200) : null); return { say: 'Added to the shop.' };
  },
  /* backup */
  async backup({ guild }) { return { file: backup(guild) }; },
  async restore({ guild, actor, q }) { const before = settings(guild); try { return { say: restore(guild, actor, q.file) }; } catch (e) { saveSettings(guild, before); throw e; } },
};

export async function web(user, q) {
  const guild = B.client.guilds.cache.get(String(q?.g || '')); if (!guild) bad('bear isn\'t in that server');
  const owner = isOwner(user), actor = await guild.members.fetch(user).catch(() => null) || (owner ? { id: user, guild, user: B.client.users.cache.get(user), roles: { highest: { position: 1e9 } }, permissions: { has: () => true } } : null);
  if (!actor || !owner && !actor.permissions.has(P.ManageGuild)) bad('you can\'t manage that server');
  const need = p => { if (!owner && !actor.permissions.has(p)) bad('you don\'t have the permission for that in Discord'); };
  if (!Object.hasOwn(OPS, q.op)) bad('bear doesn\'t know that yet: update the bot');
  return OPS[q.op]({ guild, actor, need, q, owner });
}
