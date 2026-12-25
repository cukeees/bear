// Pictures bear draws itself: a small square in the colours of a cover (or a profile picture) with that picture on it, small round
// profile pictures, and the pieces of a coloured bar. ffmpeg blurs and scales, resvg puts it together. No text, so no fonts.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { FFMPEG } from './media.js';

const W = 320, H = 320;
const draw = async svg => { const { Resvg } = await import('@resvg/resvg-js'); return new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng(); };
function ff(args, input) {
  return new Promise((yes, no) => {
    const p = spawn(FFMPEG, ['-v', 'error', '-nostdin', '-i', 'pipe:0', '-frames:v', '1', ...args, 'pipe:1'], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] }), out = [], t = setTimeout(() => p.kill('SIGKILL'), 8e3);
    p.stdin.on('error', () => { }); p.stdout.on('data', d => out.push(d)); p.on('error', e => { clearTimeout(t); no(e); });
    p.on('close', c => { clearTimeout(t); const b = Buffer.concat(out); if (c || !b.length) no(new Error('the picture can\'t be read')); else yes(b); }); p.stdin.end(input);
  });
}
async function load(src) { // an https address or a file on this computer
  if (!src) return null; if (Buffer.isBuffer(src)) return src;
  try {
    if (!/^https:\/\//.test(src)) return /^https?:/.test(src) ? null : fs.readFileSync(src);
    const r = await fetch(src, { signal: AbortSignal.timeout(6000) }); if (!r.ok || +r.headers.get('content-length') > 12e6) return null; const b = Buffer.from(await r.arrayBuffer()); return b.length < 12e6 ? b : null;
  } catch { return null; }
}
const png = ['-f', 'image2pipe', '-c:v', 'png'], jpg = ['-f', 'image2pipe', '-c:v', 'mjpeg', '-q:v', '3'], raw = ['-f', 'rawvideo'], img = (b, k) => `data:image/${k};base64,${b.toString('base64')}`;
const square = n => `scale=${n}:${n}:force_original_aspect_ratio=increase:flags=lanczos,crop=${n}:${n}`;

function hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const x = Math.max(r, g, b), n = Math.min(r, g, b), l = (x + n) / 2, d = x - n; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)), h = x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, s, l]; }
export function rgb(h, s, l) { const f = n => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; }
// the strongest colour of a picture: { hue: 0…330 in steps of 30 | 'w', accent: number for Discord, light: how bright it is }
export function palette(px) {
  const bins = Array.from({ length: 12 }, () => [0, 0, 0, 0]); let light = 0, n = px.length / 3;
  for (let k = 0; k + 2 < px.length; k += 3) { const [h, s, l] = hsl(px[k], px[k + 1], px[k + 2]), c = s * (1 - Math.abs(2 * l - 1)); light += l; if (c > .14) { const b = bins[Math.round(h / 30) % 12], a = h * Math.PI / 180; b[0] += c; b[1] += Math.cos(a) * c; b[2] += Math.sin(a) * c; b[3] += s * c; } }
  const q = bins.map((b, k) => [b, k]).sort((a, b) => b[0][0] - a[0][0])[0], b = q[0]; light /= n;
  if (b[0] / n < .015) return { hue: 'w', accent: 0xe8e4e2, light };
  const h = (Math.atan2(b[2], b[1]) * 180 / Math.PI + 360) % 360, [R, G, B] = rgb(h, Math.max(.6, Math.min(.95, b[3] / b[0])), .68); return { hue: q[1] * 30, accent: R << 16 | G << 8 | B, light };
}

// { buf: jpg, hue, accent } or null. round: for profile pictures and server icons
export async function glow(src, { round = false } = {}) {
  const b = await load(src); if (!b) return null;
  const look = palette(await ff(['-vf', 'scale=48:48:flags=area,format=rgb24', ...raw], b)), dark = look.light > .8 && look.hue === 'w' ? .42 : look.light > .6 ? .62 : .82;
  const [bg, pic] = await Promise.all([
    ff(['-vf', `scale=300:300:force_original_aspect_ratio=increase:flags=area,crop=300:300,gblur=sigma=20,eq=saturation=1.5:brightness=${look.light < .12 ? .06 : 0},colorchannelmixer=rr=${dark}:gg=${dark}:bb=${dark},scale=${W}:${H}:flags=bicubic,format=yuvj444p`, ...jpg], b),
    ff(['-vf', square(420) + ',format=rgba', ...png], b)]);
  const s = 236, x = (W - s) / 2, y = (H - s) / 2, r = round ? s / 2 : 22, turn = round ? '' : `transform="rotate(5 ${W / 2} ${H / 2})"`;
  const out = await draw(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}"><defs><clipPath id="c"><rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${r}"/></clipPath><filter id="s" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="11"/></filter></defs>
<image width="${W}" height="${H}" preserveAspectRatio="none" xlink:href="${img(bg, 'jpeg')}"/><g ${turn}><rect x="${x + 4}" y="${y + 12}" width="${s}" height="${s}" rx="${r}" fill="#000" opacity=".5" filter="url(#s)"/><image x="${x}" y="${y}" width="${s}" height="${s}" clip-path="url(#c)" xlink:href="${img(pic, 'png')}"/><rect x="${x + 1}" y="${y + 1}" width="${s - 2}" height="${s - 2}" rx="${r - 1}" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="2"/></g></svg>`);
  return { buf: await ff(['-vf', 'format=yuvj444p', ...jpg], out), hue: look.hue, accent: look.accent };
}
export async function roundPicture(src) {
  const b = await load(src); if (!b) return null; const p = await ff(['-vf', square(96) + ',format=rgba', ...png], b);
  return draw(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="96" height="96"><defs><clipPath id="c"><circle cx="48" cy="48" r="47"/></clipPath></defs><image width="96" height="96" clip-path="url(#c)" xlink:href="${img(p, 'png')}"/></svg>`);
}
// the same shapes as assets/icons/b*.png, in another colour
export function barPiece(name, hue) {
  const c = hue === 'w' ? '#f4f0ee' : `rgb(${rgb(+hue, .85, .7)})`, grey = '#5c4f4f', k = name.endsWith('k'), a = name[1] === '1' ? 20 : 0, z = name[1] === '3' ? 108 : 128, right = k ? grey : c;
  return draw(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><rect x="${a}" y="51" width="${64 - a}" height="26" fill="${c}"/><rect x="64" y="51" width="${z - 64}" height="26" fill="${right}"/>${a ? `<circle cx="20" cy="64" r="13" fill="${c}"/>` : ''}${z < 128 ? `<circle cx="108" cy="64" r="13" fill="${right}"/>` : ''}${k ? '<circle cx="64" cy="64" r="34" fill="#fff"/>' : ''}</svg>`);
}
