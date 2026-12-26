// The bridge to the dashboard on bear.cukees.com. bear calls out to the website (nothing is opened on this PC):
// every few seconds it sends its status + new log lines and picks up commands typed in the dashboard terminal.
// First start: bear shows a pairing code in this console; enter it once on bear.cukees.com/pair.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { PermissionFlagsBits as P } from 'discord.js';
import { B } from './bear.js';
import { config, isOwner } from './config.js';
import { log } from './log.js';
import { settings, saveSettings } from './db.js';
import { web, setSafe } from './web.js';

const VERSION = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
const FILE = path.join(config.dataDir, 'dashboard.json');
let state = (() => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return {}; } })();
const saveState = () => fs.writeFileSync(FILE, JSON.stringify(state, null, 2));
let soon = 0, syncing = false, bad = 0, sentLog = 0, fast = false, timer = null, results = [], failures = 0, direct = false, sending = false;
const started = Date.now();

async function api(p, body, key = state.key, ms = 15e3) {
  const r = await fetch(config.dashboardUrl + p, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-bear': '1', ...(key ? { authorization: 'Bearer ' + key } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(ms) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || `HTTP ${r.status}`); e.status = r.status; throw e; }
  return j;
}

async function pair() {
  const me = B.client.user;
  const s = await api('/api/pair/start', { name: me.username, id: me.id, avatar: me.displayAvatarURL({ size: 256 }) }, null);
  log.warn('──────────────────────────────────────────────');
  log.warn(` 🧸 pair bear with the dashboard: open ${config.dashboardUrl}/pair`);
  log.warn(`    and enter this code:  ${s.code}`);
  log.warn('    (it works for 15 minutes; bear checks every few seconds)');
  log.warn('──────────────────────────────────────────────');
  for (let k = 0; k < 300; k++) {
    await new Promise(r => setTimeout(r, 3000));
    const r = await api('/api/pair/poll?pair=' + encodeURIComponent(s.pair), null, null).catch(() => null);
    if (r?.key) { state.key = r.key; saveState(); log.ok('🧸 paired with the dashboard. Use /dashboard in Discord to log in.'); return true; }
    if (r?.expired) break;
  }
  log.warn('The pairing code expired. Restart bear for a new one.');
  return false;
}

export function status() {
  const c = B.client;
  return {
    user: c.user ? { id: c.user.id, name: c.user.username, avatar: c.user.displayAvatarURL({ size: 256 }) } : null,
    ping: c.ws.ping, uptime: Date.now() - started, memory: Math.round(process.memoryUsage().rss / 1048576), node: process.versions.node, host: `${os.hostname()} · ${os.platform()}`,
    guilds: c.guilds.cache.map(g => ({ id: g.id, name: g.name, icon: g.iconURL({ size: 64 }), members: g.memberCount })),
    version: VERSION, commands: B.commands.size, music: B.musicStatus ? B.musicStatus() : [], presence: c.user?.presence?.activities?.[0]?.name || '',
  };
}

// (1.1) While someone looks at the dashboard, the website keeps bear's question open for a few seconds and answers the moment
// something is clicked, and bear sends the answer right away. Before, both waited for the next round. An older dashboard ignores
// "wait" and works as it did.
async function sync() {
  if (syncing) return; syncing = true; timer = null; try { await round(); } finally { syncing = false; }
}
async function round() {
  const logs = log.since(sentLog).slice(-200).map(l => ({ at: l.at, level: l.level, text: l.text })), upTo = log.seq;
  const out = results.splice(0), began = Date.now();
  try {
    const r = await api('/api/bot/sync', { status: status(), logs, results: out, wait: fast }, state.key, 30e3);
    sentLog = upTo; failures = 0;
    fast = !!r.fast; direct = r.v >= 2;
    for (const cmd of r.commands || []) run(cmd);
    // someone just asked for a login link: look often until they're there
    timer = setTimeout(sync, !fast ? (Date.now() < soon ? 2000 : direct ? 10e3 : 25e3) : direct ? Math.max(50, 400 - (Date.now() - began)) : 2500);
  } catch (e) {
    results.unshift(...out);
    if (e.status === 401) { log.warn('[dashboard] the dashboard doesn\'t know this bear anymore: pairing again'); state.key = null; saveState(); stop(); return start(); }
    if (++failures === 3) log.warn('[dashboard] can\'t reach', config.dashboardUrl, '—', e.message, '(bear keeps working, it retries quietly)');
    timer = setTimeout(sync, Math.min(120e3, (fast ? 2500 : 25e3) * Math.max(1, failures / 2)));
  }
}
async function answer() {
  if (!direct || sending || !results.length) return; sending = true; const out = results.splice(0);
  try { await api('/api/bot/results', { results: out }); bad = 0; } catch { if (++bad < 6) results.unshift(...out); else bad = 0; } finally { sending = false; } // an answer nobody can store is dropped in the end
  if (results.length && direct) setTimeout(answer, bad ? Math.min(30e3, 1000 * 2 ** bad) : 300);
}
function stop() { clearTimeout(timer); timer = null; }

// a line typed in the dashboard terminal: "<command> <args…>"
async function run(cmd) {
  const ctx = { user: cmd.user, owner: isOwner(cmd.user) };
  const [name, ...args] = String(cmd.line || '').trim().split(/\s+/);
  let out;
  try {
    const c = B.terminal.get((name || '').toLowerCase());
    if (!c) out = `unknown command "${name}". type help`;
    else if (c.owner && !ctx.owner) out = 'only the bot owner can use that';
    else out = await c.run(args, ctx, String(cmd.line).trim().slice(name.length).trim());
  } catch (e) { out = 'error: ' + (e.message || e); }
  if (typeof out !== 'string') out = JSON.stringify(out, null, name === 'web' ? 0 : 2);
  results.push({ id: cmd.id, out: String(out ?? 'ok').slice(0, 900000) });
  if (direct) answer(); else if (!fast) { clearTimeout(timer); timer = setTimeout(sync, 300); }
}

export async function loginLink(user, client) {
  if (!config.dashboard || !state.key) return null;
  const guilds = [];
  for (const g of client.guilds.cache.values()) {
    if (isOwner(user.id)) { guilds.push({ id: g.id, name: g.name, icon: g.iconURL({ size: 64 }) }); continue; }
    const m = await g.members.fetch(user.id).catch(() => null);
    if (m?.permissions.has(P.ManageGuild)) guilds.push({ id: g.id, name: g.name, icon: g.iconURL({ size: 64 }) });
  }
  const r = await api('/api/bot/login', { user: { id: user.id, name: user.username, avatar: user.displayAvatarURL({ size: 128 }) }, owner: isOwner(user.id), guilds });
  soon = Date.now() + 120e3; if (!fast && timer) { // (no timer = a round is running, and the next one is soon anyway)
    clearTimeout(timer); timer = setTimeout(sync, 1500); }
  return r.url;
}

async function canManage(userId, guildId) {
  if (isOwner(userId)) return true;
  const g = B.client.guilds.cache.get(guildId); if (!g) return false;
  const m = await g.members.fetch(userId).catch(() => null); return !!m?.permissions.has(P.ManageGuild);
}
const actorOf = async (userId, guildId) => { const g = B.client.guilds.cache.get(guildId); return await g.members.fetch(userId).catch(() => null) || { id: userId, guild: g, roles: { highest: { position: 1e9 } } }; };

export function registerTerminal() {
  B.cmd('help', 'help — all terminal commands', (a, ctx) => [...B.terminal.entries()].filter(([, c]) => ctx.owner || !c.owner).map(([, c]) => c.help).sort().join('\n'), { owner: false });
  B.cmd('status', 'status — how bear is doing', () => { const s = status(); return `${s.user?.name} · ${s.guilds.length} servers · ping ${s.ping} ms · ${s.memory} MB · up ${Math.round(s.uptime / 60000)} min · ${s.host} · node ${s.node}`; });
  B.cmd('guilds', 'guilds — the servers bear is in', (a, ctx) => B.client.guilds.cache.map(g => `${g.id}  ${g.name} (${g.memberCount})`).join('\n'));
  B.cmd('leave', 'leave <guildId> — make bear leave a server', async ([g]) => { const guild = B.client.guilds.cache.get(g); if (!guild) return 'no such server'; await guild.leave(); return `left ${guild.name}`; });
  B.cmd('say', 'say <channelId> <text> — send a message', async ([ch], ctx, rest) => { const c = await B.client.channels.fetch(ch).catch(() => null); if (!c?.isTextBased()) return 'no such channel'; await c.send({ content: rest.slice(ch.length).trim(), allowedMentions: { parse: [] } }); return 'sent'; });
  B.cmd('dm', 'dm <userId> <text> — DM someone as bear', async ([u], ctx, rest) => { const user = await B.client.users.fetch(u).catch(() => null); if (!user) return 'no such user'; await user.send(rest.slice(u.length).trim()); return `sent to ${user.tag}`; });
  B.cmd('activity', 'activity <playing|listening|watching|custom> <text> — bear\'s status line', ([type, ...t]) => { const types = { playing: 0, listening: 2, watching: 3, competing: 5, custom: 4 }; const ty = types[type] ?? 4; const text = (ty === 4 && !(type in types) ? [type, ...t] : t).join(' '); B.client.user.setActivity(ty === 4 ? { name: 'custom', state: text, type: 4 } : { name: text, type: ty }); state.activity = { type: ty, text }; saveState(); return 'ok'; });
  B.cmd('online', 'online <online|idle|dnd|invisible> — bear\'s presence', ([s]) => { B.client.user.setStatus(s || 'online'); return 'ok'; });
  B.cmd('restart', 'restart — restart bear (start-bear.bat or the host brings it back)', () => { log.warn('restart from the dashboard'); setTimeout(() => process.exit(3), 1500); return 'restarting…'; });
  B.cmd('sync-commands', 'sync-commands — send the slash commands to Discord again', async () => { const n = await B.syncCommands(); return `sent ${n} commands`; });
  B.cmd('logs', 'logs [n] — the last log lines', ([n]) => log.last(Math.min(+n || 50, 500)).map(l => `${new Date(l.at).toLocaleTimeString('en-GB')} ${l.level} ${l.text}`).join('\n'));
  B.cmd('ping', 'ping — pong', () => `pong · ${B.client.ws.ping} ms`, { owner: false });
  B.cmd('whoami', 'whoami — your dashboard login', (a, ctx) => `${ctx.user}${ctx.owner ? ' (owner)' : ''}`, { owner: false });
  B.cmd('channels', 'channels <guildId> — text/voice channels and roles of a server', async ([g], ctx) => {
    if (!await canManage(ctx.user, g)) return 'you can\'t manage that server';
    const guild = B.client.guilds.cache.get(g);
    return { channels: guild.channels.cache.filter(c => !c.isThread()).sort((a, b) => a.rawPosition - b.rawPosition).map(c => ({ id: c.id, name: c.name, type: c.type })), roles: guild.roles.cache.filter(r => r.id !== g && !r.managed).sort((a, b) => b.position - a.position).map(r => ({ id: r.id, name: r.name, color: r.hexColor })) };
  }, { owner: false });
  B.cmd('web', 'web <json> — what the dashboard\'s pages use', async (a, ctx, rest) => {
    let q; try { q = JSON.parse(rest); } catch { return { error: 'bad request' }; }
    try { return await web(ctx.user, q) ?? {}; } catch (e) { if (!(e instanceof TypeError)) return { error: e.message }; log.error(`[dashboard] ${q?.op}`, e); return { error: 'something went wrong, it\'s in bear\'s log' }; }
  }, { owner: false });
  B.cmd('settings', 'settings <guildId> [set <path> <json> | patch <json> | reset] — a server\'s settings', async ([g, op, p], ctx, rest) => {
    if (!g) return 'settings <guildId>';
    if (!await canManage(ctx.user, g)) return 'you can\'t manage that server';
    const s = settings(g);
    if (!op) return s;
    if (op === 'reset') { if ((settings(g).counters || []).length) return 'remove the counter channels first (/config counters-off)'; const { resetSettings } = await import('./db.js'); resetSettings(g); return 'reset to the defaults'; }
    const copy = structuredClone(s), guild = B.client.guilds.cache.get(g); if (!guild) return 'no such server'; const actor = await actorOf(ctx.user, g);
    if (op === 'set') setSafe(guild, actor, copy, p, JSON.parse(rest.split(/\s+/).slice(3).join(' ')));
    else if (op === 'patch') { const j = JSON.parse(rest.slice(rest.indexOf('patch') + 5).trim()); for (const [k, v] of Object.entries(j)) setSafe(guild, actor, copy, k, v); }
    else return 'unknown: use set, patch or reset';
    saveSettings(g, copy);
    log.info(`[dashboard] settings of ${B.client.guilds.cache.get(g)?.name || g} changed by ${ctx.user}`);
    return 'saved';
  }, { owner: false });
}

export function start() {
  if (!config.dashboard) return;
  if (state.activity && B.client.user) { const a = state.activity; B.client.user.setActivity(a.type === 4 ? { name: 'custom', state: a.text, type: 4 } : { name: a.text, type: a.type }); }
  if (!state.key) { pair().then(ok => ok && sync()).catch(e => log.warn('[dashboard] pairing failed:', e.message, '— is', config.dashboardUrl, 'online?')); return; }
  sentLog = Math.max(0, log.seq - 100);
  sync();
}
