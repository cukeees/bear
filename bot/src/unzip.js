// A small reader for zip files people upload (songs for /guess). Only what is needed: names, sizes, stored or deflated files.
import { inflateRawSync } from 'node:zlib';
export function* unzip(buf, { maxFiles = 200, maxFile = 80e6, want = () => true } = {}) {
  let e = -1; for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { e = i; break; } if (e < 0) throw new Error('that isn\'t a zip file');
  const n = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16), out = 0;
  for (let k = 0; k < n && out < maxFiles; k++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) throw new Error('the zip file is damaged');
    const flags = buf.readUInt16LE(p + 8), how = buf.readUInt16LE(p + 10), packed = buf.readUInt32LE(p + 20), size = buf.readUInt32LE(p + 24), a = buf.readUInt16LE(p + 28), b = buf.readUInt16LE(p + 30), c = buf.readUInt16LE(p + 32), at = buf.readUInt32LE(p + 42), name = buf.toString('utf8', p + 46, p + 46 + a); p += 46 + a + b + c;
    if (name.endsWith('/') || /(^|\/)(__MACOSX|\._)/.test(name) || !want(name)) continue; if (flags & 1) throw new Error('the zip file has a password'); if (size > maxFile || !size) continue;
    if (at + 30 > buf.length || buf.readUInt32LE(at) !== 0x04034b50) throw new Error('the zip file is damaged'); const from = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28), raw = buf.subarray(from, from + packed);
    if (how !== 0 && how !== 8) continue; out++; yield { name, data: how ? inflateRawSync(raw, { maxOutputLength: maxFile }) : raw };
  }
}
