// Pixel pictures that move: scenes painted beforehand (assets/cards, made by art/cards), with a person's picture and words put in
// while bear runs, written as a GIF. No other program is needed for it.
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const DIR = new URL('../assets/cards/', import.meta.url), read = n => gunzipSync(fs.readFileSync(new URL(n, DIR)));

/* ---- letters: Fredoka, with M PLUS Rounded and Jua for what it doesn't have ---- */
const FONTS = ['Fredoka_700Bold.ttf', 'MPLUSRounded1c_900Black.ttf', 'Jua_400Regular.ttf'].map(f => fileURLToPath(new URL(f, DIR))), LATIN = [FONTS[0]];
let known; const can = c => { known ||= JSON.parse(fs.readFileSync(new URL('letters.json', DIR), 'utf8')); const n = c.codePointAt(0); let a = 0, b = known.length - 1; while (a <= b) { const m = a + b >> 1; if (n < known[m][0]) b = m - 1; else if (n > known[m][1]) a = m + 1; else return true; } return false; };
/** only what the letters can write: fancy ones become normal ones, emojis go */
export function plain(s, other = 'friend') { const keep = t => [...String(t ?? '').normalize('NFKC')].filter(can).join('').replace(/\s+/g, ' ').trim(); return keep(s) || keep(other) || 'friend'; }
const xml = s => s.replace(/[<>&"']/g, c => `&#${c.charCodeAt(0)};`), easy = s => /^[\x20-\x7e\u00a0-\u00ff·’…]*$/.test(s);
const svg = (t, size, w, h, body) => new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><text x="${size}" y="${size * 1.3}" font-family="Fredoka" font-weight="700" font-size="${size}" ${body}>${xml(t)}</text></svg>`, { font: { fontFiles: easy(t) ? LATIN : FONTS, loadSystemFonts: false, defaultFontFamily: 'Fredoka' } });
const wide = new Map();
/** how wide some words are at size 100 */
export function width(t) { if (!t) return 0; let w = wide.get(t); if (w === undefined) { const b = svg(t, 100, 100 * ([...t].length + 3), 200, 'fill="#fff"').getBBox(); w = b ? b.x + b.width - 100 : 0; wide.set(t, w); if (wide.size > 300) wide.clear(); } return w; }
/** the biggest size that fits, and the words cut only if even the smallest doesn't */
export function fit(t, max, size, least = 34) { const w = width(t), s = Math.min(size, max / w * 100); if (!(s < least)) return { t, size: Math.floor(s) }; const a = [...t]; while (a.length > 1 && width(a.join('').trimEnd() + '…') * least / 100 > max) a.pop(); return { t: a.join('').trimEnd() + '…', size: least }; }
const hex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
function letters(t, size, color, edge) { // the drawn words with a tight box around them
  const w = Math.ceil(width(t) * size / 100 + size * 2), h = Math.ceil(size * 2), line = Math.max(5, size * .17), p = svg(t, size, w, h, edge ? `fill="${hex(color)}" stroke="${hex(edge)}" stroke-width="${line * 2}" stroke-linejoin="round" paint-order="stroke"` : `fill="${hex(color)}"`).render(), px = p.pixels; return { w: p.width, h: p.height, px, x: size, y: size * 1.3 - size * .34 };
}

// (1.11) the middles of o, a, e, d… are open: a thin dark line inside, then you see through. Before, the thick outline filled them up to a dot
function holes(map, w, h, ink, rim) {
  const n = w * h, out = new Uint8Array(n), todo = [0]; out[0] = 1; const go = i => { if (!out[i] && !ink.has(map[i])) { out[i] = 1; todo.push(i); } };
  while (todo.length) { const i = todo.pop(), x = i % w; if (x) go(i - 1); if (x < w - 1) go(i + 1); if (i >= w) go(i - w); if (i < n - w) go(i + w); }
  const R = Math.ceil(rim), near = []; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y <= rim * rim) near.push(y * w + x);
  for (let i = R * w + R; i < n - R * w - R; i++) if (map[i] && !out[i] && !ink.has(map[i]) && !near.some(d => ink.has(map[i + d]))) map[i] = 0;
}

/* ---- scenes ---- */
const cache = new Map();
/** { w, h, ms[], colors[[r,g,b]], back[], front[], slots } — frames are bytes, one per pixel, 0 = see-through */
export function scene(name) {
  let s = cache.get(name); if (s) return s; const b = read(name + '.gz'), n = b.readUInt32LE(0), head = JSON.parse(b.subarray(4, 4 + n)), size = head.w * head.h, at = k => b.subarray(4 + n + k * size, 4 + n + (k + 1) * size);
  s = { ...head, back: head.back.map(at), front: head.front.map(k => k < 0 ? null : at(k)) }; cache.set(name, s); if (cache.size > 4) cache.delete(cache.keys().next().value); return s;
}
export const scenes = () => fs.readdirSync(DIR).filter(f => f.endsWith('.gz')).map(f => f.slice(0, -3));

/* ---- few colours for a picture (median cut) ---- */
export function reduce(px, max = 48) {
  let boxes = [Array.from({ length: px.length / 3 }, (_, i) => i)]; const span = b => { let best = [0, 0]; for (let c = 0; c < 3; c++) { let lo = 255, hi = 0; for (const i of b) { const v = px[i * 3 + c]; if (v < lo) lo = v; if (v > hi) hi = v; } const d = (hi - lo) * [1, 1.2, .8][c]; if (d > best[0]) best = [d, c]; } return best; };
  let info = boxes.map(span);
  while (boxes.length < max) { let k = -1, m = 0; for (let i = 0; i < boxes.length; i++) { const v = info[i][0] * Math.sqrt(boxes[i].length); if (boxes[i].length > 1 && v > m) { m = v; k = i; } } if (k < 0) break; const c = info[k][1], b = boxes[k].sort((x, y) => px[x * 3 + c] - px[y * 3 + c]), h = b.length >> 1, a1 = b.slice(0, h), a2 = b.slice(h); boxes.splice(k, 1, a1, a2); info.splice(k, 1, span(a1), span(a2)); }
  const colors = [], map = new Uint8Array(px.length / 3); boxes.forEach((b, k) => { let r = 0, g = 0, l = 0; for (const i of b) { r += px[i * 3]; g += px[i * 3 + 1]; l += px[i * 3 + 2]; map[i] = k; } colors.push([r / b.length | 0, g / b.length | 0, l / b.length | 0]); }); return { colors, map };
}

/* ---- the GIF ---- */
const table = new Uint16Array(1 << 20);
function lzw(px, bits) {
  let out = Buffer.allocUnsafe(65536), p = 1, start = 0, acc = 0, n = 0; const byte = v => { if (p + 2 >= out.length) out = Buffer.concat([out, Buffer.allocUnsafe(out.length)]); out[p++] = v; if (p - start === 256) { out[start] = 255; start = p++; } }, put = (c, s) => { acc |= c << n; n += s; while (n >= 8) { byte(acc & 255); acc >>>= 8; n -= 8; } };
  const clear = 1 << bits, end = clear + 1; let size = bits + 1, next = end + 1; table.fill(0); put(clear, size); let cur = px[0];
  for (let i = 1; i < px.length; i++) { const v = px[i], key = cur << 8 | v, hit = table[key]; if (hit) { cur = hit; continue; } put(cur, size); if (next < 4096) { table[key] = next++; if (next > (1 << size) && size < 12) size++; } else { put(clear, size); table.fill(0); size = bits + 1; next = end + 1; } cur = v; }
  put(cur, size); put(end, size); if (n) byte(acc & 255); if (p - start > 1) { out[start] = p - start - 1; } else p = start; out[p++] = 0; return Buffer.from(out.subarray(0, p));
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
const Z = 3; // the scene is painted in big points, pictures and letters go in three times as sharp
/** words: { slot: text }, face: { n, px, px2 } (n × n, 3 bytes per pixel) */
export function paint(s, words = {}, face = null) {
  const w = s.w * Z, h = s.h * Z, colors = [...s.colors], ink = new Map(), color = c => { const k = c.join(); if (!ink.has(k)) { const i = colors.findIndex(x => x[0] === c[0] && x[1] === c[1] && x[2] === c[2]); ink.set(k, i >= 0 ? i + 1 : colors.push(c)); } return ink.get(k); }, mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const bar = s.slots.bar && words.bar != null ? s.slots.bar : null, barInk = bar && [bar.color, bar.light, bar.dark].map(color);
  // words become maps of colours: 0 = nothing there
  const lines = (s.slots.text || []).filter(t => words[t.name]).map(t => {
    const f = fit(words[t.name], t.max * Z, t.size, t.least), L = letters(f.t, f.size, t.color, t.edge), under = t.edge || t.bg, ramp = Array.from({ length: 7 }, (_, i) => color(mix(under, t.color, i / 6))), map = new Uint8Array(L.w * L.h), d = t.color.map((v, i) => v - under[i]), dd = d.reduce((a, v) => a + v * v, 0) || 1; let x0 = L.w, x1 = 0;
    for (let i = 0; i < map.length; i++) { const a = L.px[i * 4 + 3]; if (a < (t.edge ? 128 : 24)) continue; let q = a / 255; if (t.edge) { q = 0; for (let c = 0; c < 3; c++) q += (L.px[i * 4 + c] * 255 / a - under[c]) * d[c]; q /= dd; } map[i] = ramp[Math.max(0, Math.min(6, Math.round(q * 6)))]; const x = i % L.w; if (x < x0) x0 = x; if (x > x1) x1 = x; }
    if (t.edge) holes(map, L.w, L.h, new Set(ramp.slice(3)), Math.max(1.5, f.size * .035));
    const wide = width(f.t) * f.size / 100; return { ...t, map, w: L.w, h: L.h, x0, x1, left: Math.round(t.x * Z - L.x - (t.align === 'center' ? wide / 2 : t.align === 'right' ? wide : 0)), top: Math.round(t.y * Z - L.y) };
  });
  const people = [[s.slots.face, face], [s.slots.face2, face?.px2 && { n: face.n, px: face.px2 }]].filter(([F, p]) => F && p).map(([F, face], at, all) => {
    let px = face.px; if (F.tint) { // coffee colours: dark to light, with the contrast pulled up
      px = Uint8Array.from(px); const [d, l] = F.tint, g = i => px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11, many = new Uint32Array(257); for (let i = 0; i < px.length; i += 3) many[(g(i) | 0) + 1]++; for (let i = 1; i < 257; i++) many[i] += many[i - 1]; const n = px.length / 3, lo = many.findIndex(v => v > n * .03), hi = many.findIndex(v => v > n * .97), tone = new Float32Array(256).map((_, v) => .55 * Math.max(0, Math.min(1, (v - lo) / Math.max(40, hi - lo))) + .45 * many[v] / n);
      for (let i = 0; i < px.length; i += 3) { const c = mix(d, l, tone[g(i) | 0]); px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; }
    }
    const q = reduce(px, Math.min(F.tint ? 24 : 160, (255 - colors.length) / (all.length - at) | 0)), base = colors.length + 1; colors.push(...q.colors); return { F, n: face.n, q, base };
  });
  const big = new Map(), grow = f => { let o = big.get(f); if (!o) { o = new Uint8Array(w * h); for (let y = 0; y < s.h; y++) { const at = y * Z * w; for (let x = 0; x < s.w; x++) { const v = f[y * s.w + x]; if (v) o.fill(v, at + x * Z, at + x * Z + Z); } for (let k = 1; k < Z; k++) o.copyWithin(at + k * w, at, at + w); } big.set(f, o); } return o; };
  const frames = s.back.map((b, k) => {
    const o = Uint8Array.from(grow(b)); big.delete(b);
    for (const { F, n, q, base } of people) { const f = F.at[k]; if (!f) continue; const [cx, cy, r, turn = 0, show = 1, flat = 0] = f, R = r * Z, wide = 1 + flat, high = 1 - flat, X = cx * Z, Y = cy * Z, co = Math.cos(turn) / R, si = Math.sin(turn) / R; for (let y = Math.max(0, Math.ceil(Y - R * high)); y <= Math.min(h - 1, Y + R * high); y++) for (let x = Math.max(0, Math.ceil(X - R * wide)); x <= Math.min(w - 1, X + R * wide); x++) { const a = (x - X) / wide, c = (y - Y) / high, d = a * a + c * c; if (d > R * R || show < 1 && Math.sqrt(d) / R + .12 * Math.sin(Math.atan2(c, a) * 5 + 1) > show * 1.15) continue; const u = ((a * co + c * si) + 1) / 2 * n | 0, v = ((c * co - a * si) + 1) / 2 * n | 0; if (u >= 0 && v >= 0 && u < n && v < n) o[y * w + x] = base + q.map[v * n + u]; } }
    const front = () => { const f = s.front[k]; if (f) { const g = grow(f); for (let i = 0; i < o.length; i++) if (g[i]) o[i] = g[i]; big.delete(f); } };
    if (!s.slots.frontLast) front();
    if (bar) { const H = bar.h * Z, n = Math.round(bar.w * Z * Math.max(0, Math.min(1, +words.bar || 0)) * (bar.at?.[k] ?? 1)), r = Math.min(H, n) / 2; for (let y = 0; y < H; y++) for (let x = 0; x < n; x++) { const a = Math.max(r - x - .5, x + .5 - (n - r), 0), c = y + .5 - H / 2; if (a * a + c * c <= H * H / 4) o[(bar.y * Z + y) * w + bar.x * Z + x] = barInk[y < H * .28 ? 1 : y > H * .74 ? 2 : 0]; } }
    for (const t of lines) { const at = t.at ? t.at[k] : [0, 0, 1]; if (!at) continue; const L = t.left + at[0] * Z, T = t.top + at[1] * Z, end = t.x0 + (t.x1 - t.x0 + 1) * (at[2] ?? 1); for (let y = 0; y < t.h; y++) { const Y = T + y; if (Y < 0 || Y >= h) continue; for (let x = t.x0; x < end; x++) { const v = t.map[y * t.w + x], X = L + x; if (v && X >= 0 && X < w) o[Y * w + X] = v; } } }
    if (s.slots.frontLast) front(); return o;
  });
  return { frames, colors, ms: s.ms, w, h, lines };
}
export const make = (name, words, face) => { const p = paint(scene(name), words, face); return gif(p.w, p.h, p.frames, p.ms, p.colors, 1); };
