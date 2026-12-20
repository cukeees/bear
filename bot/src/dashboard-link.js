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
import { settings, saveSettings, DEFAULTS } from './db.js';

const FILE = path.join(config.dataDir, 'dashboard.json');
let state = (() => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return {}; } })();
const saveState = () => fs.writeFileSync(FILE, JSON.stringify(state, null, 2));
let sentLog = 0, fast = false, timer = null, results = [], failures = 0;
const started = Date.now();

async function api(p, body, key = state.key) {
  const r = await fetch(config.dashboardUrl + p, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-bear': '1', ...(key ? { authorization: 'Bearer ' + key } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15e3) });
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
    commands: B.commands.size, music: B.musicStatus ? B.musicStatus() : [], presence: c.user?.presence?.activities?.[0]?.name || '',
  };
}

async function sync() {
  const logs = log.since(sentLog).slice(-200).map(l => ({ at: l.at, level: l.level, text: l.text }));
  const out = results.splice(0);
  try {
    const r = await api('/api/bot/sync', { status: status(), logs, results: out });
    sentLog = log.seq; failures = 0;
    fast = !!r.fast;
    for (const cmd of r.commands || []) run(cmd);
  } catch (e) {
    results.unshift(...out);
    if (e.status === 401) { log.warn('[dashboard] the dashboard doesn\'t know this bear anymore: pairing again'); state.key = null; saveState(); stop(); return start(); }
    if (++failures === 3) log.warn('[dashboard] can\'t reach', config.dashboardUrl, '—', e.message, '(bear keeps working, it retries quietly)');
  }
  timer = setTimeout(sync, fast ? 2500 : 25e3);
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
  if (typeof out !== 'string') out = JSON.stringify(out, null, 2);
  results.push({ id: cmd.id, out: String(out ?? 'ok').slice(0, 60000) });
  if (!fast) { clearTimeout(timer); timer = setTimeout(sync, 300); }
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
  return r.url;
}

async function canManage(userId, guildId) {
  if (isOwner(userId)) return true;
  const g = B.client.guilds.cache.get(guildId); if (!g) return false;
  const m = await g.members.fetch(userId).catch(() => null); return !!m?.permissions.has(P.ManageGuild);
}
// only change settings that exist, with a value of the same kind
function setSafe(s, p, value) {
  const keys = p.split('.'); let o = s, d = DEFAULTS;
  for (const k of keys.slice(0, -1)) { if (typeof o?.[k] !== 'object' || o[k] === null || Array.isArray(o[k])) throw new Error(`no setting "${p}"`); o = o[k]; d = d?.[k]; }
  const last = keys.at(-1);
  if (!(last in o) && !(d && last in d) && !(o && typeof o === 'object' && ['rewards', 'autoReact', 'persistRoles', 'warnActions'].includes(keys.at(-2)))) throw new Error(`no setting "${p}"`);
  const cur = o[last] ?? d?.[last];
  if (cur !== null && cur !== undefined && value !== null && typeof cur !== typeof value) throw new Error(`"${p}" needs a ${Array.isArray(cur) ? 'list' : typeof cur}`);
  o[last] = value;
}

export function registerTerminal() {
  B.cmd('help', 'help — all terminal commands', (a, ctx) => [...B.terminal.entries()].filter(([, c]) => ctx.owner || !c.owner).map(([, c]) => c.help).sort().join('\n'), { owner: false });
  B.cmd('status', 'status — how bear is doing', () => { const s = status(); return `${s.user?.name} · ${s.guilds.length} servers · ping ${s.ping} ms · ${s.memory} MB · up ${Math.round(s.uptime / 60000)} min · ${s.host} · node ${s.node}`; });
  B.cmd('guilds', 'guilds — the servers bear is in', (a, ctx) => B.client.guilds.cache.map(g => `${g.id}  ${g.name} (${g.memberCount})`).join('\n'));
  B.cmd('leave', 'leave <guildId> — make bear leave a server', async ([g]) => { const guild = B.client.guilds.cache.get(g); if (!guild) return 'no such server'; await guild.leave(); return `left ${guild.name}`; });
  B.cmd('say', 'say <channelId> <text> — send a message', async ([ch], ctx, rest) => { const c = await B.client.channels.fetch(ch).catch(() => null); if (!c?.isTextBased()) return 'no such channel'; await c.send({ content: rest.slice(ch.length).trim(), allowedMentions: { parse: [] } }); return 'sent'; });
  B.cmd('dm', 'dm <userId> <text> — DM someone as bear', async ([u], ctx, rest) => { const user = await B.client.users.fetch(u).catch(() => null); if (!user) return 'no such user'; await user.send(rest.slice(u.length).trim()); return `sent to ${user.tag}`; });
  B.cmd('activity', 'activity <playing|listening|watching|custom> <text> — bear\'s status line', ([type, ...t]) => { const types = { playing: 0, listening: 2, watching: 3, competing: 5, custom: 4 }; const ty = types[type] ?? 4; const text = (ty === 4 && !(type in types) ? [type, ...t] : t).join(' '); B.client.user.setActivity(ty === 4 ? { name: 'custom', state: text, type: 4 } : { name: text, type: ty }); state.activity = { type: ty, text }; saveState(); return 'ok'; });
  B.cmd('online', 'online <online|idle|dnd|invisible> — bear\'s presence', ([s]) => { B.client.user.setStatus(s || 'online'); return 'ok'; });
  B.cmd('restart', 'restart — restart bear (start-bear.bat brings it back)', () => { log.warn('restart from the dashboard'); setTimeout(() => process.exit(3), 1500); return 'restarting…'; });
  B.cmd('sync-commands', 'sync-commands — send the slash commands to Discord again', async () => { const n = await B.syncCommands(); return `sent ${n} commands`; });
  B.cmd('logs', 'logs [n] — the last log lines', ([n]) => log.last(Math.min(+n || 50, 500)).map(l => `${new Date(l.at).toLocaleTimeString('en-GB')} ${l.level} ${l.text}`).join('\n'));
  B.cmd('ping', 'ping — pong', () => `pong · ${B.client.ws.ping} ms`, { owner: false });
  B.cmd('whoami', 'whoami — your dashboard login', (a, ctx) => `${ctx.user}${ctx.owner ? ' (owner)' : ''}`, { owner: false });
  B.cmd('channels', 'channels <guildId> — text/voice channels and roles of a server', async ([g], ctx) => {
    if (!await canManage(ctx.user, g)) return 'you can\'t manage that server';
    const guild = B.client.guilds.cache.get(g);
    return { channels: guild.channels.cache.filter(c => !c.isThread()).sort((a, b) => a.rawPosition - b.rawPosition).map(c => ({ id: c.id, name: c.name, type: c.type })), roles: guild.roles.cache.filter(r => r.id !== g && !r.managed).sort((a, b) => b.position - a.position).map(r => ({ id: r.id, name: r.name, color: r.hexColor })) };
  }, { owner: false });
  B.cmd('settings', 'settings <guildId> [set <path> <json> | patch <json> | reset] — a server\'s settings', async ([g, op, p], ctx, rest) => {
    if (!g) return 'settings <guildId>';
    if (!await canManage(ctx.user, g)) return 'you can\'t manage that server';
    const s = settings(g);
    if (!op) return s;
    if (op === 'reset') { const { resetSettings } = await import('./db.js'); resetSettings(g); return 'reset to the defaults'; }
    const copy = structuredClone(s);
    if (op === 'set') setSafe(copy, p, JSON.parse(rest.split(/\s+/).slice(3).join(' ')));
    else if (op === 'patch') { const j = JSON.parse(rest.slice(rest.indexOf('patch') + 5).trim()); for (const [k, v] of Object.entries(j)) setSafe(copy, k, v); }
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
