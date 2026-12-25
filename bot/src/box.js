// How bear's answers look. The commands write normal embeds; on the way out every answer to a command, button or menu becomes one
// box (Discord's "components v2"): text, picture and buttons together, with the person's small round picture in front of a name.
// A message can't go back from a box to an embed, so whatever is sent to a message that is a box is turned into one as well.
import { MessageFlags } from 'discord.js';
import { sign, face } from './icons.js';
import { glow } from './glow.js';
import { log } from './log.js';

const V2 = MessageFlags.IsComponentsV2, J = v => v?.toJSON ? v.toJSON() : v, txt = content => ({ type: 10, content }), line = () => ({ type: 14, divider: true, spacing: 1 });
const nameOf = f => f?.name || f?.data?.name || (typeof f?.attachment === 'string' ? f.attachment.split(/[\\/]/).pop() : 'file'), PIC = /\.(png|jpe?g|gif|webp)$/i;
const isBox = m => !!m?.flags?.has?.(V2);
const marks = s => String(s).replace(/^✅ ?/, () => sign('ok') + ' ').replace(/^❌ ?/, () => sign('no') + ' ');
const within = (p, ms) => Promise.race([p.catch(() => null), new Promise(r => { setTimeout(() => r(null), ms).unref?.(); })]);

export async function boxOf(e, files = []) {
  e = { ...J(e) }; const parts = [], used = new Set(), use = u => { if (u?.startsWith('attachment://')) used.add(u.slice(13)); return u; };
  const g = e.bearGlow ? await within(glow(e.bearGlow.url, { round: e.bearGlow.round !== false }), 1800) : null, small = e.author?.icon_url ? await face(e.author.icon_url) : '';
  let head = ''; if (e.author?.name) head = `${small}${small ? '' : '-# '}${e.author.url ? `[${e.author.name}](${e.author.url})` : e.author.name}`;
  const main = [e.title ? `### ${e.url ? `[${e.title}](${e.url})` : e.title}` : '', e.description ? marks(e.description) : ''].filter(Boolean).join('\n');
  if (g) { files = [...files, { attachment: g.buf, name: 'glow.jpg' }]; used.add('glow.jpg'); parts.push({ type: 9, components: [txt([head, main].filter(Boolean).join('\n') || '🧸')], accessory: { type: 11, media: { url: 'attachment://glow.jpg' } } }); }
  else {
    const t = [head, main].filter(Boolean).join('\n'), th = use(e.thumbnail?.url || (e.bearGlow ? e.bearGlow.url : null));
    if (t && th) parts.push({ type: 9, components: [txt(t)], accessory: { type: 11, media: { url: th } } }); else if (t) parts.push(txt(t)); else if (th) parts.push({ type: 12, items: [{ media: { url: th } }] });
  }
  if (e.fields?.length) {
    // short facts: "name  value", one per line. longer ones get their own small heading
    if (parts.length) parts.push(line()); const rows = [];
    for (const f of e.fields) { const n = String(f.name), v = f.inline ? String(f.value).replace(/\n/g, ' · ') : String(f.value); if (n === '\u200b') rows.push(v); else if (f.inline && !v.includes('\n') && v.length < 90) rows.push(`**${n}**  ${v}`); else rows.push(`${rows.length ? '\n' : ''}**${n}**\n${v}`); }
    parts.push(txt(rows.join('\n')));
  }
  if (e.image?.url) parts.push({ type: 12, items: [{ media: { url: use(e.image.url) } }] });
  const foot = [e.footer?.text, e.timestamp ? `<t:${Math.floor(new Date(e.timestamp) / 1000)}:f>` : ''].filter(Boolean).join(' · '); if (foot) parts.push(txt('-# ' + foot));
  return { box: { type: 17, accent_color: g?.accent ?? e.color ?? 0xff8fc0, components: parts.length ? parts : [txt('🧸')] }, files, used };
}
export const glowing = (e, url, o = {}) => { e.data.bearGlow = { url, ...o }; return e; }; // read (and taken out) by boxOf

const size = l => l.reduce((n, c) => n + (c.content?.length || 0) + size(c.components || []), 0), count = l => l.reduce((n, c) => n + 1 + count(c.components || []) + (c.accessory ? 1 : 0), 0);
const flagBits = f => Array.isArray(f) ? f.reduce((a, b) => a | flagBits(b), 0) : typeof f === 'bigint' ? Number(f) : typeof f === 'number' ? f : f == null ? 0 : MessageFlags[f] || Number(f.bitfield || 0);
const noGlow = p => p?.embeds?.length ? { ...p, embeds: p.embeds.map(e => { const j = { ...J(e) }, g = j.bearGlow; delete j.bearGlow; if (g && !j.thumbnail) j.thumbnail = { url: g.url }; return j; }) } : p;

// a payload with embeds → the same as a box. must: the message is a box already, so everything has to become one
export async function boxed(p, { must = false, last = null } = {}) {
  if (typeof p === 'string') p = { content: p }; if (!p || p.poll || flagBits(p.flags) & V2 || (!must && !p.embeds?.length)) return p;
  let files = p.files || [], used = new Set(), boxes = [];
  const rows = (p.components || []).map(J);
  if (must && !p.embeds?.length && !p.content && p.components) { // only the buttons change: keep what is there
    const c = structuredClone(last || []); if (!c.length) return null; const strip = o => { if (Array.isArray(o)) return o.map(strip); if (!o || typeof o !== 'object') return o; const r = {}; for (const [k, v] of Object.entries(o)) if (k !== 'id' || typeof v === 'string') r[k] = k === 'media' ? { url: v.url } : strip(v); return r; };
    boxes = strip(c); const b = boxes.findLast(x => x.type === 17) || boxes.at(-1); b.components = b.components.filter(x => x.type !== 1); while (b.components.at(-1)?.type === 14) b.components.pop(); if (rows.length) b.components.push(...rows);
    return { flags: flagBits(p.flags) | V2, components: boxes, allowedMentions: p.allowedMentions || { parse: [] } };
  }
  if (p.content) boxes.push(p.embeds?.length ? txt(p.content) : { type: 17, accent_color: 0xff8fc0, components: [txt(marks(p.content))] });
  for (const e of p.embeds || []) { const r = await boxOf(e, files); files = r.files; for (const u of r.used) used.add(u); boxes.push(r.box); }
  if (!boxes.length) boxes.push({ type: 17, components: [txt('🧸')] }); const b = boxes.at(-1), left = files.filter(f => !used.has(nameOf(f)));
  if (left.some(f => PIC.test(nameOf(f)))) b.components.push({ type: 12, items: left.filter(f => PIC.test(nameOf(f))).slice(0, 10).map(f => ({ media: { url: 'attachment://' + nameOf(f) } })) });
  for (const f of left.filter(f => !PIC.test(nameOf(f)))) b.components.push({ type: 13, file: { url: 'attachment://' + nameOf(f) } });
  if (rows.length) b.components.push(...rows);
  if (size(boxes) > 3900 || count(boxes) > 40) { if (!must) return p; for (const x of boxes) for (const y of x.components || []) if (y.content?.length > 3000) y.content = y.content.slice(0, 3000) + '…'; } // too much for a box: a normal embed
  const { embeds, content, components, flags, ...rest } = p; // text in a box would ping people, an embed never did
  const people = content ? [...new Set([...content.matchAll(/<@!?(\d+)>/g)].map(m => m[1]))] : [];
  return { ...rest, ...(files.length ? { files } : {}), flags: flagBits(flags) | V2, components: boxes, allowedMentions: p.allowedMentions || { parse: [], users: people } };
}

// from now on this interaction answers with boxes
export function dress(i) {
  let fresh = false; const wait = i.deferReply; if (wait) i.deferReply = (...a) => { fresh = true; return wait.apply(i, a); }; // a new answer, not the message with the button
  let mine = null; // null = not sent yet, false = a normal message, [] = the box that was sent
  for (const [name, onMine] of [['reply', true], ['editReply', true], ['update', false], ['followUp', false]]) {
    const real = i[name]; if (typeof real !== 'function') continue;
    i[name] = async p => {
      const old = name === 'update' ? isBox(i.message) : name === 'editReply' ? Array.isArray(mine) || (mine === null && !fresh && isBox(i.message)) : false;
      const normal = (name === 'update' || (name === 'editReply' && mine === null && !fresh && i.message)) && !old || (name === 'editReply' && mine === false); // stays what it was
      let out = p; const last = name === 'editReply' && Array.isArray(mine) ? mine : (i.message?.components || []).map(J);
      if (!normal) try { out = await boxed(p, { must: !!old, last }); if (out === null) return; } catch (e) { log.warn('[box]', e.message); out = p; }
      out = noGlow(out); const r = await real.call(i, out);
      if (onMine) mine = flagBits(out?.flags) & V2 ? (out.components || []).map(J) : false; return r;
    };
  }
  return i;
}
