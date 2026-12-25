// The picture for /np: the song on a background made from its own cover, with the person's profile picture.
// Drawn on the bot itself: ffmpeg blurs the cover, resvg draws the text. Fonts are in assets/fonts (all SIL Open Font License).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './config.js';
import { FFMPEG } from './media.js';
import { clock } from './util.js';

const DIR = path.join(ROOT, 'assets', 'fonts'), W = 1120, H = 472, TEXT = 644, X = 56;
let R = null, ranges = null;
async function ready() {
  if (R) return; const { Resvg } = await import('@resvg/resvg-js');
  ranges = JSON.parse(fs.readFileSync(path.join(DIR, 'ranges.json'), 'utf8'));
  const fontFiles = fs.readdirSync(DIR).filter(f => f.endsWith('.ttf')).map(f => path.join(DIR, f));
  R = svg => new Resvg(svg, { font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Noto Sans' }, imageRendering: 0 });
}
const xml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const known = c => { let a = 0, b = ranges.length - 1; while (a <= b) { const m = a + b >> 1; if (c < ranges[m][0]) b = m - 1; else if (c > ranges[m][1]) a = m + 1; else return true; } return false; };
// emojis are left out; if letters are missing in the fonts, there is no picture (null) and the normal card is used
export function clean(s) {
  const t = String(s || '').normalize('NFC').replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\uFE0E\uFE0F\u200B-\u200F\u2060]/gu, m => /[©®™\d#*]/.test(m) ? m : '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return [...t].every(c => known(c.codePointAt(0))) ? t : null;
}

function ff(args, input) {
  return new Promise((yes, no) => {
    const p = spawn(FFMPEG, ['-v', 'error', '-nostdin', ...args], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] }), out = [], t = setTimeout(() => p.kill('SIGKILL'), 10e3);
    p.stdin.on('error', () => { }); p.stdout.on('data', d => out.push(d)); p.on('error', e => { clearTimeout(t); no(e); });
    p.on('close', c => { clearTimeout(t); const b = Buffer.concat(out); if (c || !b.length) no(new Error('the picture can\'t be read')); else yes(b); }); p.stdin.end(input);
  });
}
async function load(url) {
  if (!/^https:\/\//.test(url || '')) return null;
  try { const r = await fetch(url, { signal: AbortSignal.timeout(7000) }); if (!r.ok || +r.headers.get('content-length') > 12e6) return null; const b = Buffer.from(await r.arrayBuffer()); return b.length < 12e6 ? b : null; } catch { return null; }
}
const square = (buf, n) => ff(['-i', 'pipe:0', '-frames:v', '1', '-vf', `scale=${n}:${n}:force_original_aspect_ratio=increase:flags=lanczos,crop=${n}:${n}`, '-f', 'image2pipe', '-c:v', 'png', 'pipe:1'], buf);

/* ---- colours ---- */
const lum = (r, g, b) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
function hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const x = Math.max(r, g, b), n = Math.min(r, g, b), l = (x + n) / 2, d = x - n; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)), h = x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, s, l]; }
// what the cover is like: its strongest colour, and how much the background has to be darkened for white text
export function palette(raw) {
  const bins = new Map(); let top = 0;
  for (let k = 0; k + 2 < raw.length; k += 3) { const [r, g, b] = [raw[k], raw[k + 1], raw[k + 2]], [h, s, l] = hsl(r, g, b), c = s * (1 - Math.abs(2 * l - 1)); if (c > .13) { const q = Math.floor(h / 24), v = bins.get(q) || [0, 0, 0]; v[0] += c; v[1] += h * c; v[2] += s * c; bins.set(q, v); } }
  const best = [...bins.values()].sort((a, b) => b[0] - a[0])[0]; top = best ? best[0] / (raw.length / 3) : 0;
  const colour = top > .012; return { accent: colour ? `hsl(${Math.round(best[1] / best[0])},${Math.round(Math.min(.95, Math.max(.6, best[2] / best[0])) * 100)}%,76%)` : '#ffffff', colour };
}
async function background(cover) {
  const tiny = await ff(['-i', 'pipe:0', '-frames:v', '1', '-vf', 'scale=48:48:flags=area,format=rgb24', '-f', 'rawvideo', 'pipe:1'], cover), look = palette(tiny);
  // blurred small (fast), more colourful, then large
  const mk = dark => ff(['-i', 'pipe:0', '-frames:v', '1', '-vf', `scale=280:280:flags=area,crop=280:118,gblur=sigma=26,eq=saturation=1.55,colorchannelmixer=rr=${dark}:gg=${dark}:bb=${dark},scale=${W}:${H}:flags=bicubic,format=rgb24`, '-f', 'image2pipe', '-c:v', 'mjpeg', '-q:v', '2', 'pipe:1'], cover);
  // the brightest spot behind the text has to stay dark enough: 4.5:1 for white
  const raw = await ff(['-i', 'pipe:0', '-frames:v', '1', '-vf', 'scale=280:280:flags=area,crop=280:118,gblur=sigma=26,eq=saturation=1.55,crop=190:118:0:0,scale=24:15:flags=area,format=rgb24', '-f', 'rawvideo', 'pipe:1'], cover);
  let dark = .82; for (; dark > .2; dark -= .04) { let m = 0; for (let k = 0; k + 2 < raw.length; k += 3) m = Math.max(m, lum(raw[k] * dark, raw[k + 1] * dark, raw[k + 2] * dark)); if (1.05 / (m + .05) >= 5) break; }
  return { jpg: await mk(dark.toFixed(2)), ...look };
}

/* ---- text ---- */
const width = (t, size, font) => { const b = R(`<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="300"><text x="0" y="200" font-family="${font}" font-weight="${font.startsWith('Fig') ? 600 : 400}" font-size="${size}">${xml(t)}</text></svg>`).getBBox(); return b ? b.x + b.width : 0; };
function shorten(t, size, font, max) { if (width(t, size, font) <= max) return t; const a = [...t]; let lo = 0, hi = a.length; while (lo < hi) { const m = lo + hi + 1 >> 1; if (width(a.slice(0, m).join('').trimEnd() + '…', size, font) <= max) lo = m; else hi = m - 1; } return a.slice(0, lo).join('').trimEnd() + '…'; }
function title(t) {
  const F = 'Bagel Fat One, Noto Sans JP, Noto Sans KR, Noto Sans';
  for (const s of [92, 80, 70]) if (width(t, s, F) <= TEXT) return { size: s, lines: [t], F };
  const s = 56, words = t.includes(' ') ? t.split(' ') : [...t], gap = t.includes(' ') ? ' ' : ''; let a = '', k = 0;
  while (k < words.length && width(a ? a + gap + words[k] : words[k], s, F) <= TEXT) { a = a ? a + gap + words[k] : words[k]; k++; }
  if (!a) return { size: s, lines: [shorten(t, s, F, TEXT)], F }; const rest = words.slice(k).join(gap);
  return { size: s, lines: rest ? [a, shorten(rest, s, F, TEXT)] : [a], F };
}

export async function npPicture({ name, avatar, title: t0, artist, album, cover, pos, dur, paused }) {
  await ready(); const t = clean(t0), who = clean(name), ar = clean(artist), al = clean(album); if (!t || ar === null) return null;
  const [cb, ab] = await Promise.all([load(cover), load(avatar)]); if (!cb) return null;
  const [cv, bg, av] = await Promise.all([square(cb, 480), background(cb), ab ? square(ab, 128).catch(() => null) : null]);
  const F = "font-family=\"Figtree, Noto Sans JP, Noto Sans KR, Noto Sans\"", S = 'Figtree, Noto Sans JP, Noto Sans KR, Noto Sans', img = (b, k = 'png') => `data:image/${k};base64,${b.toString('base64')}`;
  const T = title(t), two = T.lines.length > 1, y0 = two ? 176 : 206, step = 62, yA = y0 + (two ? step : 0) + (two ? 48 : 54);
  const sub = shorten(ar || al || '', 34, S, TEXT), third = ar && al && al.toLowerCase() !== t.toLowerCase() && !two ? shorten(al, 27, S, TEXT) : '';
  const has = dur > 0 && pos != null, at = has ? Math.max(0, Math.min(1, pos / dur)) : 0, bw = TEXT - 30, by = 378, whoX = av ? X + 78 : X;
  const line = shorten(`${who || 'someone'} is listening on Brew`, 28, S, TEXT - 80);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs><clipPath id="c"><rect x="744" y="70" width="320" height="320" rx="24"/></clipPath><clipPath id="a"><circle cx="${X + 30}" cy="72" r="30"/></clipPath><filter id="s" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="16"/></filter>
<linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs>
<image width="${W}" height="${H}" preserveAspectRatio="none" xlink:href="${img(bg.jpg, 'jpeg')}"/><rect width="${W}" height="${H}" fill="url(#g)"/>
<g transform="rotate(4 904 230)"><rect x="750" y="86" width="320" height="320" rx="24" fill="#000" opacity=".5" filter="url(#s)"/><image x="744" y="70" width="320" height="320" clip-path="url(#c)" xlink:href="${img(cv)}"/><rect x="745" y="71" width="318" height="318" rx="23" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="2"/></g>
${av ? `<image x="${X}" y="42" width="60" height="60" clip-path="url(#a)" xlink:href="${img(av)}"/><circle cx="${X + 30}" cy="72" r="31" fill="none" stroke="${bg.accent}" stroke-width="4"/>` : ''}
<text x="${whoX}" y="82" font-family="${S}" font-weight="600" font-size="28" fill="#fff">${xml(line)}</text>
${T.lines.map((l, k) => `<text x="${X - 3}" y="${y0 + k * step}" font-family="${T.F}" font-size="${T.size}" fill="#fff">${xml(l)}</text>`).join('')}
<text x="${X}" y="${yA}" font-family="${S}" font-weight="600" font-size="34" fill="#fff">${xml(sub)}</text>${third ? `<text x="${X}" y="${yA + 40}" font-family="${S}" font-weight="600" font-size="27" fill="#fff" opacity=".8">${xml(third)}</text>` : ''}
${has ? `<rect x="${X}" y="${by}" width="${bw}" height="12" rx="6" fill="#fff" opacity=".26"/><rect x="${X}" y="${by}" width="${Math.max(12, bw * at)}" height="12" rx="6" fill="${bg.accent}"/><circle cx="${X + Math.max(6, Math.min(bw - 6, bw * at))}" cy="${by + 6}" r="14" fill="#fff"/>
<text x="${X}" y="430" ${F} font-weight="700" font-size="23" fill="#fff">${clock(pos)}${paused ? ' · paused' : ''}</text><text x="${X + bw}" y="430" text-anchor="end" ${F} font-weight="700" font-size="23" fill="#fff">${clock(dur)}</text>` : dur > 0 || paused ? `<text x="${X}" y="430" ${F} font-weight="700" font-size="23" fill="#fff">${[dur > 0 ? clock(dur) : '', paused ? 'paused' : ''].filter(Boolean).join(' · ')}</text>` : ''}
</svg>`;
  const png = R(svg).render().asPng();
  return ff(['-i', 'pipe:0', '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'mjpeg', '-pix_fmt', 'yuvj444p', '-q:v', '2', 'pipe:1'], png);
}
