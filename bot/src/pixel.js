// Pixel pictures that move: scenes painted beforehand (assets/cards, made by art/cards), with a person's picture and words put in
// while bear runs, written as a GIF. No other program is needed for it.
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';

const DIR = new URL('../assets/cards/', import.meta.url), read = n => gunzipSync(fs.readFileSync(new URL(n, DIR)));

/* ---- letters ---- */
let fonts;
function font(k) {
  if (!fonts) { const b = read('font.gz'); fonts = []; for (let p = 0; p < b.length;) { const end = p + 4 + b.readUInt32LE(p), m = new Map(); p += 4; while (p < end) { const w = b[p + 3], h = b[p + 4], n = Math.ceil(w * h / 8); m.set(b.readUInt16LE(p), { adv: b[p + 2], w, h, x: b.readInt8(p + 5), y: b.readInt8(p + 6), d: b.subarray(p + 7, p + 7 + n) }); p += 7 + n; } fonts.push(m); } }
  return { bold: [fonts[0], fonts[1]], normal: [fonts[1], fonts[0]], small: [fonts[2], fonts[1]] }[k] || [fonts[0], fonts[1]];
}
const glyph = (f, c) => { for (const m of f) { const g = m.get(c.codePointAt(0)); if (g) return g; } return null; };
/** only what the font can write: fancy letters become normal ones, emojis go */
export function plain(s, other = 'friend') {
  const f = font('bold'), keep = t => [...t].filter(c => glyph(f, c)).join('').replace(/\s+/g, ' ').trim(), a = keep(String(s ?? '').normalize('NFKC')); if (a.length) return a;
  const o = keep(String(other ?? '').normalize('NFKC')); return o || 'friend';
}
export const width = (t, k = 'bold', size = 1) => [...t].reduce((n, c) => n + (glyph(font(k), c)?.adv || 0), 0) * size;
export function shorten(t, max, k = 'bold', size = 1) { if (width(t, k, size) <= max) return t; let a = [...t]; while (a.length && width(a.join('') + '..', k, size) > max) a.pop(); return a.join('').trimEnd() + '..'; }

/* ---- scenes ---- */
const cache = new Map();
/** { w, h, ms[], colors[[r,g,b]], back[], front[], slots } — frames are bytes, one per pixel, 0 = see-through */
export function scene(name) {
  let s = cache.get(name); if (s) return s; const b = read(name + '.gz'), n = b.readUInt32LE(0), head = JSON.parse(b.subarray(4, 4 + n)), size = head.w * head.h, at = k => b.subarray(4 + n + k * size, 4 + n + (k + 1) * size);
  s = { ...head, back: head.back.map(at), front: head.front.map(k => k < 0 ? null : at(k)) }; cache.set(name, s); if (cache.size > 4) cache.delete(cache.keys().next().value); return s;
}
export const scenes = () => fs.readdirSync(DIR).filter(f => f.endsWith('.gz') && f !== 'font.gz').map(f => f.slice(0, -3));

/* ---- few colours for a picture (median cut) ---- */
export function reduce(px, max = 48) {
  let boxes = [Array.from({ length: px.length / 3 }, (_, i) => i)]; const span = b => { let best = [0, 0]; for (let c = 0; c < 3; c++) { let lo = 255, hi = 0; for (const i of b) { const v = px[i * 3 + c]; if (v < lo) lo = v; if (v > hi) hi = v; } const d = (hi - lo) * [1, 1.2, .8][c]; if (d > best[0]) best = [d, c]; } return best; };
  let info = boxes.map(span);
  while (boxes.length < max) { let k = -1, m = 0; for (let i = 0; i < boxes.length; i++) { const v = info[i][0] * Math.sqrt(boxes[i].length); if (boxes[i].length > 1 && v > m) { m = v; k = i; } } if (k < 0) break; const c = info[k][1], b = boxes[k].sort((x, y) => px[x * 3 + c] - px[y * 3 + c]), h = b.length >> 1, a1 = b.slice(0, h), a2 = b.slice(h); boxes.splice(k, 1, a1, a2); info.splice(k, 1, span(a1), span(a2)); }
  const colors = [], map = new Uint8Array(px.length / 3); boxes.forEach((b, k) => { let r = 0, g = 0, l = 0; for (const i of b) { r += px[i * 3]; g += px[i * 3 + 1]; l += px[i * 3 + 2]; map[i] = k; } colors.push([r / b.length | 0, g / b.length | 0, l / b.length | 0]); }); return { colors, map };
}

/* ---- the GIF ---- */
function lzw(px, bits) {
  const out = []; let block = [], acc = 0, n = 0; const byte = v => { block.push(v); if (block.length === 255) { out.push(255, ...block); block = []; } }, put = (c, s) => { acc |= c << n; n += s; while (n >= 8) { byte(acc & 255); acc >>>= 8; n -= 8; } };
  const clear = 1 << bits, end = clear + 1; let size = bits + 1, next = end + 1, dict = new Map(); put(clear, size); let cur = px[0];
  for (let i = 1; i < px.length; i++) { const v = px[i], key = cur << 8 | v, hit = dict.get(key); if (hit !== undefined) { cur = hit; continue; } put(cur, size); if (next < 4096) { dict.set(key, next++); if (next > (1 << size) && size < 12) size++; } else { put(clear, size); dict = new Map(); size = bits + 1; next = end + 1; } cur = v; }
  put(cur, size); put(end, size); if (n) byte(acc & 255); if (block.length) out.push(block.length, ...block); out.push(0); return Buffer.from(out);
}
/** frames: bytes per pixel, colors: up to 255 of [r, g, b] for the numbers 1…; every pixel becomes scale × scale */
export function gif(w, h, frames, ms, colors, scale = 3, loop = true) {
  const W = w * scale, H = h * scale, pal = Buffer.alloc(768); colors.slice(0, 255).forEach((c, k) => { pal[k * 3 + 3] = c[0]; pal[k * 3 + 4] = c[1]; pal[k * 3 + 5] = c[2]; });
  const u16 = v => [v & 255, v >> 8], parts = [Buffer.from('GIF89a'), Buffer.from([...u16(W), ...u16(H), 0xf7, 0, 0]), pal]; if (loop) parts.push(Buffer.from([0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0'), 3, 1, 0, 0, 0])); let old = null;
  const todo = []; frames.forEach((f, k) => { let x0 = w, y0 = h, x1 = -1, y1 = -1; if (!old) [x0, y0, x1, y1] = [0, 0, w - 1, h - 1]; else for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (f[y * w + x] !== old[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 < 0) { todo.at(-1).ms += ms[k]; return; } todo.push({ f, old, x0, y0, x1, y1, ms: ms[k] }); old = f; });
  for (const t of todo) { // only the part that changed, and in it only the pixels that changed
    const fw = t.x1 - t.x0 + 1, fh = t.y1 - t.y0 + 1, px = new Uint8Array(fw * scale * fh * scale); let p = 0;
    for (let y = t.y0; y <= t.y1; y++) { const at = p; for (let x = t.x0; x <= t.x1; x++) { const i = y * w + x, v = t.old && t.old[i] === t.f[i] ? 0 : t.f[i]; for (let s = 0; s < scale; s++) px[p++] = v; } for (let s = 1; s < scale; s++) { px.copyWithin(p, at, at + fw * scale); p += fw * scale; } }
    parts.push(Buffer.from([0x21, 0xf9, 4, 0x05, ...u16(Math.max(2, Math.round(t.ms / 10))), 0, 0, 0x2c, ...u16(t.x0 * scale), ...u16(t.y0 * scale), ...u16(fw * scale), ...u16(fh * scale), 0, 8]), lzw(px, 8));
  }
  parts.push(Buffer.from([0x3b])); return Buffer.concat(parts);
}

/* ---- a scene with somebody in it ---- */
/** words: { slot: text }, face: { n, px } (n × n, 3 bytes per pixel) */
export function paint(s, words = {}, face = null) {
  const { w, h } = s, colors = [...s.colors], ink = new Map(), color = c => { const k = c.join(); if (!ink.has(k)) { const i = colors.findIndex(x => x[0] === c[0] && x[1] === c[1] && x[2] === c[2]); ink.set(k, i >= 0 ? i + 1 : colors.push(c)); } return ink.get(k); };
  if (s.slots.bar) for (const c of [s.slots.bar.color, s.slots.bar.light, s.slots.bar.dark]) color(c);
  for (const t of s.slots.text || []) { color(t.color); if (t.shade) color(t.shade); if (t.edge) color(t.edge); }
  const people = [[s.slots.face, face], [s.slots.face2, face?.px2 && { n: face.n, px: face.px2 }]].filter(([F, p]) => F && p).map(([F, face], at, all) => { let q, base, px = face.px; if (F.tint) { px = Uint8Array.from(px); const [[r0, g0, b0], [r1, g1, b1]] = F.tint, all = Array.from({ length: px.length / 3 }, (_, i) => px[i * 3] * .3 + px[i * 3 + 1] * .59 + px[i * 3 + 2] * .11).sort((a, b) => a - b), lo = all[all.length * .03 | 0], span = Math.max(40, all[all.length * .97 | 0] - lo), rank = v => { let x = 0, y = all.length; while (x < y) { const m = x + y >> 1; if (all[m] < v) x = m + 1; else y = m; } return x / all.length; }, tone = v => .55 * Math.max(0, Math.min(1, (v - lo) / span)) + .45 * rank(v); for (let i = 0; i < px.length; i += 3) { const l = tone(px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11); px[i] = r0 + (r1 - r0) * l; px[i + 1] = g0 + (g1 - g0) * l; px[i + 2] = b0 + (b1 - b0) * l; } } q = reduce(px, Math.min(F.tint ? 12 : 64, (255 - colors.length) / (all.length - at) | 0)); base = colors.length + 1; colors.push(...q.colors); return { F, face, q, base }; });
  const lines = (s.slots.text || []).filter(t => words[t.name]).map(t => { const font = t.name === 'name' ? ['bold', 'normal', 'small'].find(k => width(words.name, k) <= t.max) || 'small' : t.font, size = t.big && width(words[t.name], font, 2) <= t.max ? 2 : 1, str = shorten(words[t.name], t.max, font, size); /* a long name gets smaller letters before it is cut */ return { ...t, y: t.y - (t.big && size === 1 && t.max > 90 ? 6 : 0), font, size, str, w: width(str, font, size) }; });
  const frames = s.back.map((b, k) => {
    const o = Uint8Array.from(b), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) o[y * w + x] = v; };
    for (const { F, face, q, base } of people) { const f = F.at[k]; if (!f) continue; const [cx, cy, r, turn = 0, show = 1] = f, n = face.n, co = Math.cos(turn), si = Math.sin(turn); for (let y = -Math.ceil(r); y <= r; y++) for (let x = -Math.ceil(r); x <= r; x++) { if ((x * x + y * y) > r * r + .4) continue; if (show < 1 && ((x * 7 + y * 13 & 15) / 16 + Math.hypot(x, y) / r * .35) > show * 1.35) continue; const u = Math.floor(((x * co + y * si) / r + 1) / 2 * (n - .01)), v = Math.floor(((y * co - x * si) / r + 1) / 2 * (n - .01)); if (u < 0 || v < 0 || u >= n || v >= n) continue; set(Math.round(cx + x), Math.round(cy + y), base + q.map[v * n + u]); } }
    const fr = s.front[k]; if (fr && !s.slots.frontLast) for (let i = 0; i < o.length; i++) if (fr[i]) o[i] = fr[i];
    const bar = s.slots.bar; if (bar && words.bar != null) { const n = Math.round(bar.w * Math.max(0, Math.min(1, +words.bar || 0)) * (bar.at?.[k] ?? 1)); for (let y = 0; y < bar.h; y++) for (let x = 0; x < n; x++) set(bar.x + x, bar.y + y, color(y === 0 ? bar.light : y >= bar.h - 2 ? bar.dark : bar.color)); }
    for (const t of lines) {
      const at = t.at?.[k] === null ? null : t.at?.[k] || [0, 0, 1]; if (!at) continue; const [dx, dy, part = 1] = at, x0 = t.x + dx - (t.align === 'center' ? t.w >> 1 : t.align === 'right' ? t.w : 0), cs = [...t.str], many = Math.round(cs.length * part), G = font(t.font);
      const write = (ox, oy, v) => { let x = x0 + ox; for (const c of cs.slice(0, many)) { const g = glyph(G, c); if (!g) continue; for (let i = 0; i < g.w * g.h; i++) if (g.d[i >> 3] >> (7 - (i & 7)) & 1) for (let a = 0; a < t.size; a++) for (let b2 = 0; b2 < t.size; b2++) set(x + (g.x + i % g.w) * t.size + a, t.y + dy + oy + (-g.y - g.h + (i / g.w | 0)) * t.size + b2, v); x += g.adv * t.size; } };
      if (t.edge) for (const [a, b2] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) write(a, b2, color(t.edge)); if (t.shade) write(0, t.size, color(t.shade)); write(0, 0, color(t.color));
    }
    if (fr && s.slots.frontLast) for (let i = 0; i < o.length; i++) if (fr[i]) o[i] = fr[i];
    return o;
  });
  return { frames, colors, ms: s.ms, w, h };
}
export const make = (name, words, face, scale = 3) => { const p = paint(scene(name), words, face); return gif(p.w, p.h, p.frames, p.ms, p.colors, scale); };
