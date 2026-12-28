// A pretend Discord server and the real dashboard Worker on this computer, so bear can be tested without logging in anywhere.
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { DatabaseSync } from 'node:sqlite';
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const req = createRequire(new URL('../bot/package.json', import.meta.url)), D = req('discord.js'), { Collection, PermissionsBitField, ChannelType, PermissionFlagsBits: P } = D;
export const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bear-')); export const PORT = +process.env.PORT || 8790, URL_ = `http://localhost:${PORT}`;
Object.assign(process.env, { DATA_DIR: tmp, DASHBOARD_URL: URL_, OWNER_IDS: '900000000000000001', DISCORD_TOKEN: 'x' });

/* ---- Discord ---- */
let sid = 1000000000000000000n; const nid = () => String(sid += 7n); export const sent = [];
const face = n => `https://cdn.discordapp.com/embed/avatars/${n % 6}.png`;
export function makeGuild(client, name, people = 60) {
  const g = { id: nid(), name, ownerId: '900000000000000009', memberCount: people, premiumSubscriptionCount: 7, maximumBitrate: 96000, iconURL: () => face(people), channels: { cache: new Collection() }, roles: { cache: new Collection() }, members: { cache: new Collection() }, voiceStates: { cache: new Collection() }, invites: { fetch: async () => new Collection() } };
  const role = (n, position, color = '#b89c88', managed = false) => { const r = { id: position === 0 ? g.id : nid(), name: n, position, hexColor: color, managed, guild: g, toString() { return `<@&${this.id}>`; } }; Object.defineProperty(r, 'members', { get: () => g.members.cache.filter(m => m.roles.cache.has(r.id)) }); g.roles.cache.set(r.id, r); return r; };
  const R = g.R = { all: role('@everyone', 0), member: role('member', 1, '#7bd88f'), unv: role('unverified', 2), dj: role('dj', 3, '#ffc46b'), mod: role('moderator', 5, '#ff8fc0'), bear: role('bear', 8, '#6b4430', true), admin: role('admin', 10, '#ff5c7a') }; g.roles.everyone = R.all;
  const chan = (n, type, parentId = null) => {
    const c = { id: nid(), name: n, type, parentId, rawPosition: g.channels.cache.size, guild: g, isTextBased: () => type !== 4, isVoiceBased: () => type === 2, isThread: () => false, permissionsFor: m => ({ has: () => !(c.closed && !m?.permissions?.has(P.Administrator)) }), members: new Collection(), toString() { return `<#${this.id}>`; }, setName: async v => { c.name = v; }, delete: async () => g.channels.cache.delete(c.id), permissionOverwrites: { cache: new Collection(), edit: async () => { }, delete: async () => { } } };
    const msgs = c.msgs = new Collection(); c.messages = { fetch: async i => msgs.get(i) || Promise.reject(new Error('Unknown Message')) };
    c.send = async p => { const j = v => v?.toJSON ? v.toJSON() : v, m = { id: nid(), author: client.user, content: p.content || '', payload: p, embeds: (p.embeds || []).map(j).map(e => ({ ...e, hexColor: '#' + (e.color ?? 0).toString(16).padStart(6, '0') })), url: '', edit: async q => { Object.assign(m, { content: q.content ?? m.content, embeds: (q.embeds || []).map(j) }); return m; }, startThread: async () => { } }; m.url = `https://discord.com/channels/${g.id}/${c.id}/${m.id}`; msgs.set(m.id, m); sent.push({ channel: c, msg: m }); return m; };
    g.channels.cache.set(c.id, c); return c;
  };
  g.C = { cat: chan('community', 4), general: chan('general', 0), news: chan('news', 5), logs: chan('bear-logs', 0), staff: chan('staff-only', 0), voice: chan('hangout', 2), help: chan('help', 0) }; g.C.staff.closed = true;
  g.channels.fetch = async i => g.channels.cache.get(i); g.channels.create = async o => { const c = chan(o.name, o.type, o.parent); return c; };
  const N = ['ada', 'dee', 'milo', 'nora', 'finn', 'lua', 'theo', 'ines', 'kai', 'zoe', 'rui', 'mia', 'levi', 'sofia', 'noah', 'yuki'];
  g.add = (id, username, roles = [], perms = 0n, o = {}) => {
    const made = o.made ?? Date.now() - (30 + g.members.cache.size * 23) * 864e5, user = { id, username, tag: username, globalName: username, bot: !!o.bot, createdTimestamp: made, displayAvatarURL: () => face(g.members.cache.size + 1), send: async p => { sent.push({ dm: id, msg: p }); }, toString: () => `<@${id}>` };
    const m = { id, user, guild: g, displayName: username, joinedTimestamp: Date.now() - g.members.cache.size * 31e6, communicationDisabledUntilTimestamp: null, displayAvatarURL: user.displayAvatarURL, permissions: new PermissionsBitField(perms), manageable: true, toString: () => `<@${id}>`, send: user.send, kick: async () => { g.members.cache.delete(id); g.memberCount--; }, ban: async () => g.bans.create(id), timeout: async ms => { m.communicationDisabledUntilTimestamp = ms ? Date.now() + ms : null; }, setNickname: async v => { m.displayName = v || username; }, isCommunicationDisabled: () => false };
    m.roles = { cache: new Collection([R.all, ...roles].map(r => [r.id, r])), get highest() { return [...this.cache.values()].sort((a, b) => b.position - a.position)[0]; }, add: async r => { for (const x of [].concat(r)) { const y = g.roles.cache.get(x.id || x); if (y.position >= 8) throw new Error('Missing Permissions'); m.roles.cache.set(y.id, y); } }, remove: async r => { for (const x of [].concat(r)) m.roles.cache.delete(x.id || x); } };
    g.members.cache.set(id, m); client.users.cache.set(id, user); return m;
  };
  g.members.fetch = async q => typeof q === 'string' ? g.members.cache.get(q) || Promise.reject(Object.assign(new Error('Unknown Member'), { code: 10007 })) : g.members.cache;
  const banned = new Collection(); g.bans = { create: async (i, o = {}) => { banned.set(i, { user: client.users.cache.get(i) || { id: i, username: 'gone', displayAvatarURL: () => face(3) }, reason: o.reason }); g.members.cache.delete(i); }, remove: async i => { if (!banned.delete(i)) throw new Error('Unknown Ban'); }, fetch: async () => banned };
  g.members.me = g.add('900000000000000099', 'bear', [R.bear], P.Administrator, { bot: true });
  g.owner = g.add('900000000000000001', 'cukees', [R.admin], P.Administrator); g.manager = g.add('900000000000000002', 'manager', [R.mod], P.ManageGuild | P.ModerateMembers | P.ManageMessages); g.plain = g.add('900000000000000003', 'nobody', [R.member]);
  for (let k = g.members.cache.size; k < people; k++) g.add(String(910000000000000000n + BigInt(k)), N[k % 16] + (k > 19 ? k : ''), [R.member, ...(k % 5 ? [] : [R.dj])], 0n, k === people - 1 ? { made: Date.now() - 2 * 864e5 } : {});
  client.guilds.cache.set(g.id, g); for (const c of g.channels.cache.values()) client.channels.cache.set(c.id, c); return g;
}
export async function startBot() {
  const user = { id: '900000000000000099', username: 'bear', displayAvatarURL: () => face(5), presence: null, setActivity() { }, setStatus() { }, tag: 'bear' }, handlers = {};
  const client = { user, ws: { ping: 42 }, users: { cache: new Collection(), fetch: async i => client.users.cache.get(i) || Promise.reject(new Error('Unknown User')) }, guilds: { cache: new Collection() }, channels: { cache: new Collection(), fetch: async i => client.channels.cache.get(i) }, on: (e, f) => { (handlers[e] ||= []).push(f); }, once() { }, generateInvite: () => '' };
  const { B } = await import('../bot/src/bear.js'), dash = await import('../bot/src/dashboard-link.js'); B.client = client;
  for (const m of ['logging', 'moderation', 'automod', 'welcome', 'roles', 'tickets', 'levels', 'economy', 'utility', 'fun', 'community', 'channels', 'music', 'clips', 'brew', 'reports', 'extras', 'games', 'protect', 'server', 'regulars', 'guess', 'config']) { const x = await import(`../bot/src/modules/${m}.js`); x.register(); if (x.musicStatus) B.musicStatus = x.musicStatus; }
  for (const t of B.timers) clearInterval(t); dash.registerTerminal(); return { B, dash, client, emit: async (e, ...a) => { for (const f of handlers[e] || []) await f(...a); } };
}

/* ---- the dashboard ---- */
export async function startDashboard(file = '../dashboard/worker.js') {
  const s = new DatabaseSync(':memory:'); s.exec(fs.readFileSync(new URL('../dashboard/schema.sql', import.meta.url), 'utf8'));
  const st = (q, a = []) => ({ bind: (...x) => st(q, x), first: async () => { const r = s.prepare(q).get(...a); return r ? { ...r } : null; }, all: async () => ({ results: s.prepare(q).all(...a).map(r => ({ ...r })) }), run: async () => ({ meta: { changes: s.prepare(q).run(...a).changes } }), sync: () => s.prepare(q).run(...a) });
  const env = { DB: { prepare: q => st(q), batch: async l => { s.exec('BEGIN'); try { l.forEach(x => x.sync()); s.exec('COMMIT'); } catch (e) { s.exec('ROLLBACK'); throw e; } } } }, w = (await import(pathToFileURL(path.resolve(import.meta.dirname, file)).href)).default;
  const srv = http.createServer(async (q, r) => { const b = []; for await (const c of q) b.push(c); const x = await w.fetch(new Request(URL_ + q.url, { method: q.method, headers: q.headers, body: b.length ? Buffer.concat(b) : undefined }), env, { waitUntil: p => p.catch?.(() => { }) }); const hd = Object.fromEntries(x.headers); r.writeHead(x.status, hd); r.end(Buffer.from(await x.arrayBuffer())); });
  await new Promise(r => srv.listen(PORT, r)); return { srv, sql: s };
}
let n = 0, bad = 0; export const ok = (c, t) => { n++; if (!c) { bad++; console.log('  ✗ ' + t); } else if (process.env.V) console.log('  ✓ ' + t); };
export const done = () => { console.log(`${n - bad}/${n} checks passed`); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(bad ? 1 : 0); };
