// Storage: one SQLite file (built into Node, nothing to install) at data/bear.db
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

fs.mkdirSync(config.dataDir, { recursive: true });
export const sql = new DatabaseSync(path.join(config.dataDir, 'bear.db'));
sql.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON;`);

sql.exec(`
CREATE TABLE IF NOT EXISTS settings (guild TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS cases (id INTEGER PRIMARY KEY AUTOINCREMENT, guild TEXT, num INTEGER, type TEXT, user TEXT, mod TEXT, reason TEXT, at INTEGER, until INTEGER, active INTEGER DEFAULT 1);
CREATE INDEX IF NOT EXISTS cases_gu ON cases (guild, user);
CREATE TABLE IF NOT EXISTS levels (guild TEXT, user TEXT, xp INTEGER DEFAULT 0, level INTEGER DEFAULT 0, msgs INTEGER DEFAULT 0, last INTEGER DEFAULT 0, PRIMARY KEY (guild, user));
CREATE TABLE IF NOT EXISTS econ (guild TEXT, user TEXT, wallet INTEGER DEFAULT 0, bank INTEGER DEFAULT 0, daily INTEGER DEFAULT 0, work INTEGER DEFAULT 0, streak INTEGER DEFAULT 0, inv TEXT DEFAULT '{}', PRIMARY KEY (guild, user));
CREATE TABLE IF NOT EXISTS shop (id INTEGER PRIMARY KEY AUTOINCREMENT, guild TEXT, name TEXT, price INTEGER, role TEXT, description TEXT);
CREATE TABLE IF NOT EXISTS reminders (id INTEGER PRIMARY KEY AUTOINCREMENT, user TEXT, channel TEXT, guild TEXT, at INTEGER, text TEXT, every INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS giveaways (message TEXT PRIMARY KEY, guild TEXT, channel TEXT, host TEXT, prize TEXT, winners INTEGER, ends INTEGER, role TEXT, entrants TEXT DEFAULT '[]', ended INTEGER DEFAULT 0, picked TEXT DEFAULT '[]');
CREATE TABLE IF NOT EXISTS tags (guild TEXT, name TEXT, content TEXT, author TEXT, uses INTEGER DEFAULT 0, PRIMARY KEY (guild, name));
CREATE TABLE IF NOT EXISTS responders (id INTEGER PRIMARY KEY AUTOINCREMENT, guild TEXT, trig TEXT, reply TEXT, mode TEXT DEFAULT 'contains');
CREATE TABLE IF NOT EXISTS sticky (channel TEXT PRIMARY KEY, guild TEXT, content TEXT, last TEXT);
CREATE TABLE IF NOT EXISTS afk (guild TEXT, user TEXT, reason TEXT, at INTEGER, PRIMARY KEY (guild, user));
CREATE TABLE IF NOT EXISTS birthdays (guild TEXT, user TEXT, month INTEGER, day INTEGER, year INTEGER, PRIMARY KEY (guild, user));
CREATE TABLE IF NOT EXISTS tickets (channel TEXT PRIMARY KEY, guild TEXT, owner TEXT, num INTEGER, topic TEXT, opened INTEGER, closed INTEGER DEFAULT 0, claimed TEXT);
CREATE TABLE IF NOT EXISTS suggestions (id INTEGER PRIMARY KEY AUTOINCREMENT, guild TEXT, channel TEXT, message TEXT, author TEXT, text TEXT, status TEXT DEFAULT 'open', up TEXT DEFAULT '[]', down TEXT DEFAULT '[]', note TEXT);
CREATE TABLE IF NOT EXISTS starboard (message TEXT PRIMARY KEY, guild TEXT, star TEXT, count INTEGER);
CREATE TABLE IF NOT EXISTS rolepanels (message TEXT PRIMARY KEY, guild TEXT, channel TEXT, kind TEXT, roles TEXT, title TEXT, single INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, guild TEXT, kind TEXT, user TEXT, title TEXT, text TEXT, extra TEXT, status TEXT DEFAULT 'new', channel TEXT, message TEXT, at INTEGER);
CREATE TABLE IF NOT EXISTS brew_links (user TEXT PRIMARY KEY, token TEXT, name TEXT, at INTEGER);
CREATE TABLE IF NOT EXISTS brew_tracks (path TEXT PRIMARY KEY, title TEXT, artist TEXT, album TEXT, duration REAL, mtime INTEGER, size INTEGER, search TEXT);
CREATE TABLE IF NOT EXISTS tempvc (channel TEXT PRIMARY KEY, guild TEXT, owner TEXT);
CREATE TABLE IF NOT EXISTS invites (guild TEXT, user TEXT, inviter TEXT, code TEXT, at INTEGER, PRIMARY KEY (guild, user));
CREATE TABLE IF NOT EXISTS scheduled (id INTEGER PRIMARY KEY AUTOINCREMENT, guild TEXT, channel TEXT, text TEXT, at INTEGER, every INTEGER DEFAULT 0, author TEXT);
CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY AUTOINCREMENT, guild TEXT, user TEXT, author TEXT, text TEXT, at INTEGER);
CREATE TABLE IF NOT EXISTS bakes (guild TEXT, user TEXT, kind INTEGER, n INTEGER, PRIMARY KEY (guild, user, kind));
CREATE TABLE IF NOT EXISTS guesssongs (id INTEGER PRIMARY KEY AUTOINCREMENT, guild TEXT, title TEXT, artist TEXT, file TEXT, by TEXT, at INTEGER);
CREATE TABLE IF NOT EXISTS words (user TEXT PRIMARY KEY, day TEXT, guesses TEXT, done INTEGER, streak INTEGER, shared INTEGER);
CREATE TABLE IF NOT EXISTS bets (id TEXT PRIMARY KEY, guild TEXT, user TEXT, n INTEGER);
CREATE TABLE IF NOT EXISTS xpday (guild TEXT, user TEXT, day TEXT, xp INTEGER DEFAULT 0, PRIMARY KEY (guild, user, day));
CREATE TABLE IF NOT EXISTS applications (id INTEGER PRIMARY KEY AUTOINCREMENT, guild TEXT, user TEXT, answers TEXT, status TEXT DEFAULT 'open', by TEXT, note TEXT, channel TEXT, message TEXT, at INTEGER);
CREATE TABLE IF NOT EXISTS confessions (id INTEGER PRIMARY KEY AUTOINCREMENT, guild TEXT, num INTEGER, user TEXT, message TEXT, at INTEGER);
CREATE TABLE IF NOT EXISTS feeds (id INTEGER PRIMARY KEY AUTOINCREMENT, guild TEXT, channel TEXT, url TEXT, name TEXT, text TEXT, seen TEXT, errors INTEGER DEFAULT 0, at INTEGER);
CREATE TABLE IF NOT EXISTS npvotes (message TEXT, user TEXT, v TEXT, at INTEGER, PRIMARY KEY (message, user));
CREATE TABLE IF NOT EXISTS npsongs (message TEXT PRIMARY KEY, guild TEXT, user TEXT, title TEXT, artist TEXT, at INTEGER);
CREATE TABLE IF NOT EXISTS chanstats (guild TEXT, channel TEXT, day TEXT, n INTEGER DEFAULT 0, PRIMARY KEY (guild, channel, day));
CREATE TABLE IF NOT EXISTS stats (guild TEXT, day TEXT, msgs INTEGER DEFAULT 0, joins INTEGER DEFAULT 0, leaves INTEGER DEFAULT 0, PRIMARY KEY (guild, day));
`);

// columns added later (ALTER fails harmlessly when the column is there)
for (const m of ['ALTER TABLE reports ADD COLUMN brew INTEGER DEFAULT 0', 'ALTER TABLE levels ADD COLUMN voice INTEGER DEFAULT 0',
  'ALTER TABLE stats ADD COLUMN voice INTEGER DEFAULT 0', 'ALTER TABLE stats ADD COLUMN verified INTEGER DEFAULT 0', 'ALTER TABLE stats ADD COLUMN captchafail INTEGER DEFAULT 0', 'ALTER TABLE giveaways ADD COLUMN level INTEGER DEFAULT 0']) { try { sql.exec(m); } catch { } }

const cache = new Map();
export const db = {
  run: (q, ...a) => sql.prepare(q).run(...a),
  get: (q, ...a) => sql.prepare(q).get(...a),
  all: (q, ...a) => sql.prepare(q).all(...a),
  kvGet(k, d = null) { const r = sql.prepare('SELECT v FROM kv WHERE k = ?').get(k); if (!r) return d; try { return JSON.parse(r.v); } catch { return d; } },
  kvSet(k, v) { sql.prepare('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v').run(k, JSON.stringify(v)); },
  tx(fn) { sql.exec('BEGIN'); try { const r = fn(); sql.exec('COMMIT'); return r; } catch (e) { sql.exec('ROLLBACK'); throw e; } },
};
export const DAY = () => new Date().toISOString().slice(0, 10);
export const J = (s, d) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };

/* ---------------- per-server settings ---------------- */
export const DEFAULTS = {
  logChannel: null, modLogChannel: null,
  logs: { messages: true, members: true, moderation: true, voice: true, roles: true, channels: true, server: true, invites: true },
  welcome: { enabled: false, channel: null, message: 'welcome {user} to **{server}** 🧸 you are member #{count}', embed: true, dm: false, dmMessage: '', image: true },
  goodbye: { enabled: false, channel: null, message: '**{username}** left {server}. we are {count} now.', image: true },
  boosts: { enabled: true, channel: null, message: '{user} boosted **{server}**! thank you 💗' },
  autoroles: [], botRoles: [], restoreRoles: false,
  verify: { role: null, removeRole: null, captcha: true, minAgeDays: 0 },
  automod: {
    enabled: false, invites: true, links: false, linkAllow: ['cukees.com', 'discord.gg/cukees', 'tenor.com', 'giphy.com', 'youtube.com', 'youtu.be', 'spotify.com'],
    badwords: [], caps: false, capsPercent: 70, capsMin: 12, mentions: 5, emojis: 0, lines: 0, spamCount: 6, spamSeconds: 5, duplicates: true, zalgo: true,
    massPing: true, newAccountDays: 0, action: 'delete', timeoutMinutes: 10, ignoreRoles: [], ignoreChannels: [],
    raid: false, raidJoins: 8, raidSeconds: 10, raidAction: 'lockdown',
  },
  warnActions: { '3': 'timeout:60', '5': 'kick', '7': 'ban' },
  modRoles: [], dmOnAction: true,
  levels: { enabled: true, channel: null, message: '{user} is now level **{level}** 🍪', rewards: {}, ignoreChannels: [], ignoreRoles: [], multiplier: 1, voiceXp: true, stack: true, announce: true, image: true,
    textMin: 15, textMax: 25, cooldown: 60, voicePerMinute: 10, weekend: false, roleBonus: {} },
  economy: { enabled: true, currency: '🍪', daily: 250, workMin: 60, workMax: 220 },
  starboard: { channel: null, emoji: '⭐', threshold: 3, selfStar: false },
  suggestions: { channel: null, threads: true },
  tickets: { category: null, staffRole: null, logChannel: null, count: 0, welcome: 'hi {user}, someone will be with you soon. tell us what you need 🧸' },
  tempvoice: { hub: null, category: null, name: "{username}'s room", panel: true },
  counting: { channel: null, current: 0, lastUser: null, best: 0 },
  birthdays: { channel: null, role: null, image: true },
  brew: { announceChannel: null, reportsChannel: null, requestsChannel: null, pingRole: null },
  music: { djRole: null, volume: 100, stay: false, announce: true },
  clips: { enabled: true, ignoreChannels: [] },
  joinGate: { enabled: false, minAgeDays: 0, noAvatar: false, action: 'kick' },
  autoThread: [], autoPublish: [], mediaOnly: [], autoReact: {},
  persistRoles: {},
  apply: { open: false, channel: null, role: null, title: 'staff application', questions: ['How old are you and where are you from?', 'Why do you want to join the team?', 'What experience do you have?'], cooldownDays: 14 },
  confess: { channel: null },
  counters: [],
  auto: { question: null, songs: null, live: null, summary: false, helper: false }, // things bear does by itself (regulars.js)
};

function merge(base, over) {
  if (Array.isArray(base) || typeof base !== 'object' || base === null) return over === undefined ? structuredClone(base) : over;
  const out = {};
  for (const k of new Set([...Object.keys(base), ...Object.keys(over || {})])) out[k] = k === 'warnActions' && over?.[k] ? { ...over[k] } : k in base ? merge(base[k], over?.[k]) : over[k]; // a removed warning step stays removed
  return out;
}
export function settings(guild) {
  const id = typeof guild === 'string' ? guild : guild.id;
  if (cache.has(id)) return cache.get(id);
  const row = sql.prepare('SELECT data FROM settings WHERE guild = ?').get(id);
  const s = merge(DEFAULTS, J(row?.data, {}));
  cache.set(id, s);
  return s;
}
export function saveSettings(guild, s) {
  const id = typeof guild === 'string' ? guild : guild.id;
  cache.set(id, s);
  sql.prepare('INSERT INTO settings (guild, data) VALUES (?, ?) ON CONFLICT (guild) DO UPDATE SET data = excluded.data').run(id, JSON.stringify(s));
  return s;
}
export function update(guild, fn) { const s = settings(guild); fn(s); return saveSettings(guild, s); }
// set by "a.b.c" path (dashboard + /config)
export function setPath(guild, p, value) {
  return update(guild, s => {
    const keys = p.split('.'); let o = s;
    for (const k of keys.slice(0, -1)) { if (typeof o[k] !== 'object' || o[k] === null) o[k] = {}; o = o[k]; }
    o[keys.at(-1)] = value;
  });
}
export function resetSettings(guild) { const id = typeof guild === 'string' ? guild : guild.id; cache.delete(id); sql.prepare('DELETE FROM settings WHERE guild = ?').run(id); }
