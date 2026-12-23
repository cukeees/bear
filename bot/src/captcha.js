// The captcha picture for /verify, drawn here without any extra package: letters made of strokes, each one turned, stretched and
// bent, with lines across them. Letters that look alike (O 0 Q, I 1 L, S 5, B 8, Z 2, G 6, U V) aren't used.
import zlib from 'node:zlib';
import crypto from 'node:crypto';

const arc = (cx, cy, rx, ry, a, b, n = 12) => Array.from({ length: n + 1 }, (_, k) => { const t = (a + (b - a) * k / n) * Math.PI / 180; return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]; });
// every letter in a box of 1 × 1: a list of lines
const GLYPH = {
  A: [[[0, 1], [.5, 0], [1, 1]], [[.2, .64], [.8, .64]]],
  C: [arc(.55, .5, .5, .5, -50, -310)],
  E: [[[.95, 0], [.08, 0], [.08, 1], [.95, 1]], [[.08, .48], [.78, .48]]],
  F: [[[.95, 0], [.08, 0], [.08, 1]], [[.08, .48], [.75, .48]]],
  H: [[[.06, 0], [.06, 1]], [[.94, 0], [.94, 1]], [[.06, .5], [.94, .5]]],
  J: [[[.35, 0], [.95, 0]], [[.7, 0], [.7, .7], ...arc(.4, .7, .3, .3, 0, 170)]],
  K: [[[.08, 0], [.08, 1]], [[.92, 0], [.08, .58]], [[.38, .4], [.95, 1]]],
  M: [[[.02, 1], [.08, 0], [.5, .62], [.92, 0], [.98, 1]]],
  N: [[[.08, 1], [.08, 0], [.92, 1], [.92, 0]]],
  P: [[[.1, 1], [.1, 0], [.55, 0], ...arc(.55, .28, .38, .28, -90, 90), [.1, .56]]],
  R: [[[.1, 1], [.1, 0], [.55, 0], ...arc(.55, .27, .36, .27, -90, 90), [.1, .54]], [[.5, .54], [.95, 1]]],
  T: [[[0, 0], [1, 0]], [[.5, 0], [.5, 1]]],
  W: [[[0, 0], [.24, 1], [.5, .3], [.76, 1], [1, 0]]],
  X: [[[.04, 0], [.96, 1]], [[.96, 0], [.04, 1]]],
  Y: [[[0, 0], [.5, .5], [1, 0]], [[.5, .5], [.5, 1]]],
  3: [[...arc(.45, .26, .42, .26, -150, 80), ...arc(.45, .74, .47, .26, -80, 150)]],
  4: [[[.72, 1], [.72, 0], [.02, .68], [1, .68]]],
  7: [[[.02, 0], [.96, 0], [.36, 1]]],
  9: [[...arc(.48, .3, .42, .3, 20, 380), [.88, .4], [.62, 1]]],
};
export const LETTERS = Object.keys(GLYPH).join('');
export const code = (n = 5) => Array.from({ length: n }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join('');
const R = (a, b) => a + (b - a) * crypto.randomInt(1e6) / 1e6;

export function picture(text) {
  const W = 340, H = 120, px = new Float32Array(W * H * 3);
  const base = [[43, 28, 21], [58, 31, 42], [36, 30, 48]][crypto.randomInt(3)];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 3, v = 1 + .35 * Math.sin(x / 47 + y / 31) + R(-.06, .06); for (let c = 0; c < 3; c++) px[k + c] = base[c] * v; }
  // a line with round ends and soft edges
  const seg = (ax, ay, bx, by, w, col, op = 1) => {
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - w - 1)), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + w + 1)), y0 = Math.max(0, Math.floor(Math.min(ay, by) - w - 1)), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by) + w + 1));
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)), d = Math.hypot(x - ax - t * dx, y - ay - t * dy), a = Math.max(0, Math.min(1, w - d + .5)) * op;
      if (a > 0) { const k = (y * W + x) * 3; for (let c = 0; c < 3; c++) px[k + c] += (col[c] - px[k + c]) * a; }
    }
  };
  const p1 = R(0, 7), p2 = R(0, 7), amp = R(3, 6), len = R(26, 40);
  const bend = (x, y) => [x + amp * .7 * Math.sin(y / len * 1.3 + p2), y + amp * Math.sin(x / len + p1)];
  const COL = [[255, 143, 192], [255, 196, 107], [245, 233, 223], [201, 160, 255], [155, 220, 190]];
  for (let k = 0; k < 9; k++) { const x = R(0, W), y = R(0, H); seg(x, y, x + R(-70, 70), y + R(-40, 40), R(.8, 1.6), COL[crypto.randomInt(5)], .45); }
  const step = (W - 40) / text.length;
  [...text].forEach((ch, n) => {
    const col = COL[crypto.randomInt(5)], a = R(-.42, .42), sx = R(34, 42), sy = R(50, 62), sh = R(-.25, .25), cx = 20 + step * (n + .5) + R(-4, 4), cy = H / 2 + R(-9, 9), w = R(3, 4.2);
    for (const line of GLYPH[ch]) {
      const pts = [];
      for (let k = 0; k < line.length - 1; k++) for (let t = 0; t < 1; t += .125) pts.push([line[k][0] + (line[k + 1][0] - line[k][0]) * t, line[k][1] + (line[k + 1][1] - line[k][1]) * t]);
      pts.push(line.at(-1));
      const q = pts.map(([u, v]) => { let x = (u - .5) * sx, y = (v - .5) * sy; x += sh * y; return bend(cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)); });
      for (let k = 0; k < q.length - 1; k++) seg(...q[k], ...q[k + 1], w, col);
    }
  });
  // two long waves right through the letters
  for (let k = 0; k < 2; k++) { const y0 = R(30, 90), A = R(8, 20), L = R(40, 70), P = R(0, 7), col = COL[crypto.randomInt(5)]; for (let x = 6; x < W - 10; x += 4) seg(x, y0 + A * Math.sin(x / L + P), x + 4, y0 + A * Math.sin((x + 4) / L + P), 1.3, col, .85); }
  for (let k = 0; k < 160; k++) { const x = R(0, W), y = R(0, H); seg(x, y, x, y, R(.5, 1.3), COL[crypto.randomInt(5)], .5); }
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) for (let x = 0; x < W * 3; x++) raw[y * (1 + W * 3) + 1 + x] = Math.max(0, Math.min(255, px[y * W * 3 + x]));
  const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(8 + data.length + 4); out.writeUInt32BE(data.length, 0); b.copy(out, 4); out.writeUInt32BE(zlib.crc32(b) >>> 0, 8 + data.length); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
