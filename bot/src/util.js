// Shared helpers: bear's look, replies, time parsing, permission checks.
import { EmbedBuilder, PermissionFlagsBits as P, MessageFlags } from 'discord.js';
import { settings } from './db.js';
import { isOwner } from './config.js';

export const COLOR = { brown: 0x6b4430, pink: 0xff8fc0, ok: 0x7bd88f, bad: 0xff5c7a, warn: 0xffc46b, info: 0xc9a27e };
export const BEAR = '🧸';

export function embed(desc, o = {}) {
  const e = new EmbedBuilder().setColor(o.color ?? COLOR.pink);
  if (desc) e.setDescription(String(desc).slice(0, 4096));
  if (o.title) e.setTitle(String(o.title).slice(0, 256));
  if (o.footer) e.setFooter({ text: String(o.footer).slice(0, 2048) });
  if (o.thumb) e.setThumbnail(o.thumb);
  if (o.image) e.setImage(o.image);
  if (o.author) e.setAuthor(o.author);
  if (o.fields) e.addFields(o.fields.filter(Boolean).map(f => ({ name: String(f.name).slice(0, 256), value: String(f.value || '—').slice(0, 1024), inline: !!f.inline })));
  if (o.time) e.setTimestamp(o.time === true ? new Date() : o.time);
  if (o.url) e.setURL(o.url);
  return e;
}

// reply or follow up, whichever is possible
export async function say(i, content, o = {}) {
  const payload = typeof content === 'string' || content instanceof EmbedBuilder
    ? { embeds: [content instanceof EmbedBuilder ? content : embed(content, o)] } : content;
  try {
    if (i.deferred && !i.replied) return await i.editReply(payload); // a deferred reply keeps the visibility it was deferred with
    if (o.ephemeral) payload.flags = (Number(payload.flags) || 0) | MessageFlags.Ephemeral;
    if (i.replied) return await i.followUp(payload);
    return await i.reply(payload);
  } catch (e) { if (e.code !== 10062) throw e; } // 10062 = the interaction expired
}
export const ok = (i, text, o = {}) => say(i, `✅ ${text}`, { color: COLOR.ok, ...o });
export const fail = (i, text, o = {}) => say(i, `❌ ${text}`, { color: COLOR.bad, ephemeral: true, ...o });
export const info = (i, text, o = {}) => say(i, text, { color: COLOR.info, ...o });

// "10m", "1h30m", "2d", "1w", "90" (minutes) → milliseconds
export function parseTime(s) {
  if (s == null) return null;
  s = String(s).trim().toLowerCase();
  if (/^\d+$/.test(s)) return +s * 60e3;
  const re = /(\d+(?:\.\d+)?)\s*(s|sec|secs|seconds?|m|min|mins|minutes?|h|hr|hrs|hours?|d|days?|w|weeks?|mo|months?|y|years?)/g;
  const unit = { s: 1e3, m: 60e3, h: 3600e3, d: 86400e3, w: 604800e3, mo: 2592000e3, y: 31536000e3 };
  let total = 0, m, any = false;
  while ((m = re.exec(s))) { any = true; const u = m[2].startsWith('mo') ? 'mo' : m[2][0]; total += parseFloat(m[1]) * unit[u]; }
  return any ? Math.round(total) : null;
}
export function dur(ms, short = false) {
  ms = Math.max(0, Math.round(ms));
  const parts = [], u = [['d', 86400e3, 'day'], ['h', 3600e3, 'hour'], ['m', 60e3, 'minute'], ['s', 1e3, 'second']];
  for (const [k, v, name] of u) { const n = Math.floor(ms / v); if (n) { parts.push(short ? n + k : `${n} ${name}${n === 1 ? '' : 's'}`); ms -= n * v; } }
  return parts.slice(0, short ? 3 : 2).join(short ? ' ' : ', ') || (short ? '0s' : '0 seconds');
}
export const clock = sec => { sec = Math.max(0, Math.floor(sec || 0)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };
export const ts = (ms, f = 'R') => `<t:${Math.floor(ms / 1000)}:${f}>`;
export const cut = (s, n) => { s = String(s ?? ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
export const esc = s => String(s ?? '').replace(/([*_`~|>\\])/g, '\\$1');
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const num = n => Number(n || 0).toLocaleString('en-US');
export const sleep = ms => new Promise(r => setTimeout(r, ms));

// {user} {username} {server} {count} {level} … in welcome/level messages
export function fill(t, member, extra = {}) {
  const g = member?.guild;
  const v = {
    user: member ? `<@${member.id}>` : '', username: member?.user?.username || '', displayname: member?.displayName || member?.user?.globalName || member?.user?.username || '',
    tag: member?.user?.tag || '', id: member?.id || '', server: g?.name || '', count: g?.memberCount ?? '', ...extra,
  };
  return String(t || '').replace(/\{(\w+)\}/g, (m, k) => k.toLowerCase() in v ? String(v[k.toLowerCase()]) : m);
}

// is this member staff? (Manage Server, a mod role from /config, or the bot owner)
export function isMod(member, perm = P.ModerateMembers) {
  if (!member) return false;
  if (isOwner(member.id)) return true;
  if (member.permissions?.has(P.Administrator) || member.permissions?.has(perm)) return true;
  const s = settings(member.guild);
  return s.modRoles.some(r => member.roles.cache.has(r));
}
export const isAdmin = m => !!m && (isOwner(m.id) || m.permissions?.has(P.ManageGuild));

// may this person let bear hand out this role? returns an error text or null
export function giveable(actor, role) {
  const g = role.guild; if (role.managed) return `@${role.name} belongs to a bot, nobody can be given it`;
  if (role.position >= g.members.me.roles.highest.position) return `@${role.name} is above bear's own role`;
  if (!isOwner(actor.id) && g.ownerId !== actor.id && role.position >= actor.roles.highest.position) return `@${role.name} is as high as your own role or higher`;
  return null;
}
// can `actor` act on `target`? returns an error text or null
export function hierarchy(actor, target, me) {
  if (!target) return null;
  if (target.id === actor.id) return 'You can\'t do that to yourself.';
  if (target.id === target.guild.ownerId) return 'That\'s the server owner.';
  if (target.id === me.id) return 'I can\'t do that to myself 🧸';
  if (actor.id !== actor.guild.ownerId && !isOwner(actor.id) && target.roles.highest.position >= actor.roles.highest.position) return 'Their highest role is the same as or above yours.';
  if (target.roles.highest.position >= me.roles.highest.position) return 'Their highest role is above mine: move my role higher in Server Settings → Roles.';
  return null;
}
export function chunk(arr, n) { const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out; }
export const P_ = P;
