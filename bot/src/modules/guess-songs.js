// The server's own songs for /guess: files somebody uploads, for songs that are on no streaming site (unreleased ones, their own music).
// bear only keeps twenty-four seconds of each, the loudest part, in data/guess. The files themselves aren't kept.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import fsp from 'node:fs/promises'; import path from 'node:path';
import { db } from '../db.js'; import { config } from '../config.js'; import { FFMPEG, net, songSite, sound } from '../media.js'; import { AUDIO, tagsOf } from '../library.js'; import { unzip } from '../unzip.js'; import { norm } from '../find.js';
export const DIR = path.join(config.dataDir, 'guess'), LEN = 24, MOST = 500;
const run = (args, max = 40e6) => new Promise((yes, no) => { const p = spawn(FFMPEG, ['-hide_banner', '-nostdin', ...args], { windowsHide: true }), out = []; let n = 0, err = ''; const t = setTimeout(() => p.kill('SIGKILL'), 60e3); p.stdout.on('data', d => { n += d.length; if (n > max) p.kill('SIGKILL'); else out.push(d); }); p.stderr.on('data', d => { err = (err + d).slice(-4000); }); p.on('error', no); p.on('close', c => { clearTimeout(t); c === 0 ? yes({ out: Buffer.concat(out), err }) : no(new Error('that file couldn\'t be read')); }); });
/** where the loudest stretch starts, in seconds: nearly always the hook */
export async function hook(file, len = LEN) {
  const { out } = await run(['-v', 'error', '-i', file, '-map', '0:a:0', '-t', '900', '-ac', '1', '-ar', '4000', '-f', 's16le', 'pipe:1']), n = Math.floor(out.length / 8000), e = []; for (let s = 0; s < n; s++) { let x = 0; for (let k = 0; k < 4000; k += 2) { const v = out.readInt16LE((s * 4000 + k) * 2); x += v * v; } e.push(Math.sqrt(x / 2000)); }
  if (n <= len) return 0; let sum = e.slice(0, len).reduce((a, b) => a + b, 0), top = sum, at = 0; for (let s = 1; s + len <= n; s++) { sum += e[s + len - 1] - e[s - 1]; if (sum > top * 1.01) { top = sum; at = s; } } return at;
}
/** how much louder or quieter a piece has to be so every round is equally loud */
export async function gain(file) { const { err } = await run(['-i', file, '-map', '0:a:0', '-af', 'ebur128=framelog=quiet', '-f', 'null', '-']), i = +(err.match(/I:\s+(-?[\d.]+) LUFS/g)?.at(-1)?.match(/-?[\d.]+/)?.[0] ?? -16); return i < -60 ? 0 : Math.max(-14, Math.min(10, -16 - i)); }
export async function piece(file, out, at = null) { const from = at ?? await hook(file); await run(['-v', 'error', '-y', '-ss', String(from), '-i', file, '-map', '0:a:0', '-vn', '-map_metadata', '-1', '-t', String(LEN), '-c:a', 'libopus', '-b:a', '192000', '-ar', '48000', '-ac', '2', '-f', 'ogg', out]); return out; }
// "Juice WRLD - Song (prod. x) [unreleased].mp3" → Juice WRLD, Song
export function named(name, artist = '') { let b = path.basename(name, path.extname(name)).replace(/_/g, ' ').replace(/^\d{1,3}[\s.\-]+(?=\D)/, '').replace(/\s*[([](?:[^)\]]*\b(?:prod|unreleased|leak(?:ed)?|snippet|cdq|og|hq|full|official|audio|video|lyrics?|free|explicit)\b[^)\]]*)[)\]]/gi, '').replace(/\s+(?:prod\.?|unreleased)\b.*$/i, '').trim(); const m = b.split(/\s+[-–]\s+/); if (m.length > 1 && (!artist || norm(m[0]).includes(norm(artist)) || norm(artist).includes(norm(m[0])))) return { artist: artist || m[0].trim(), title: m.slice(1).join(' - ').trim() }; return { artist, title: b }; }
export const all = g => db.all('SELECT * FROM guesssongs WHERE guild = ? ORDER BY artist COLLATE NOCASE, title COLLATE NOCASE', g);
export const rows = (g, artist) => all(g).filter(s => !artist || norm(s.artist).split(' and ').concat(norm(s.artist)).some(a => a === norm(artist) || norm(s.artist).includes(norm(artist))) ).map(s => ({ title: s.title, artist: s.artist, url: 'own:' + s.id, cover: null, own: true }));
export const fileOf = id => { const s = db.get('SELECT file FROM guesssongs WHERE id = ?', +id); return s ? path.join(DIR, s.file) : null; };
export async function addFile(g, by, file, name, o = {}) {
  const t = await tagsOf(file), n = named(name, o.artist || t.artist || ''), title = (o.title || t.title && named(t.title + '.x', o.artist || t.artist || '').title || n.title).slice(0, 80).trim(), artist = (o.artist || t.artist || n.artist || '').slice(0, 60).trim(); if (!norm(title)) throw new Error('it has no title');
  if (!norm(artist)) throw new Error('I don\'t know the artist: fill in `artist:`'); const list = all(g); if (list.length >= MOST) throw new Error(`there is room for ${MOST} songs`); const old = list.find(s => norm(s.title) === norm(title) && norm(s.artist) === norm(artist));
  await fsp.mkdir(DIR, { recursive: true }); const f = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.ogg`; await piece(file, path.join(DIR, f), o.at ?? null);
  if (old) { db.run('UPDATE guesssongs SET file = ?, title = ?, artist = ? WHERE id = ?', f, title, artist, old.id); await fsp.unlink(path.join(DIR, old.file)).catch(() => { }); } else db.run('INSERT INTO guesssongs (guild, title, artist, file, by, at) VALUES (?, ?, ?, ?, ?, ?)', g, title, artist, f, by, Date.now()); return { title, artist, again: !!old };
}
/** an uploaded song or a zip full of them */
export async function add(g, by, a, o = {}) {
  const good = [], bad = [], dir = await fsp.mkdtemp(path.join((fs.mkdirSync(path.join(config.dataDir, 'cache'), { recursive: true }), config.dataDir), 'cache', 'gs-'));
  const one = async (name, data) => { const f = path.join(dir, 'x' + path.extname(name).toLowerCase()); try { await fsp.writeFile(f, data); good.push(await addFile(g, by, f, name, o)); } catch (e) { bad.push(`${path.basename(name)}: ${e.message}`); } finally { await fsp.unlink(f).catch(() => { }); } };
  try {
    const zip = /\.zip$/i.test(a.name); if (!zip && !AUDIO.has(path.extname(a.name).toLowerCase())) throw new Error('that is no song and no zip'); const mb = Math.min(100, config.maxUploadMB); if (a.size > mb * 1048576) throw new Error(`that is bigger than ${mb} MB, split it into smaller zips`);
    const r = await fetch(a.url, { signal: AbortSignal.timeout(120e3) }); if (!r.ok) throw new Error('the download failed'); const buf = Buffer.from(await r.arrayBuffer());
    if (zip) { for (const x of unzip(buf, { want: n => AUDIO.has(path.extname(n).toLowerCase()) })) await one(x.name, x.data); if (!good.length && !bad.length) throw new Error('there are no songs in that zip'); } else await one(a.name, buf);
  } catch (e) { bad.push(`${a.name}: ${e.message}`); } finally { await fsp.rm(dir, { recursive: true, force: true }).catch(() => { }); }
  return { good, bad };
}
export async function remove(g, id) { const s = db.get('SELECT * FROM guesssongs WHERE guild = ? AND id = ?', g, +id); if (!s) return null; db.run('DELETE FROM guesssongs WHERE id = ?', s.id); await fsp.unlink(path.join(DIR, s.file)).catch(() => { }); return s; }

/* ---- an artist's own page or a playlist on SoundCloud or YouTube ---- */
export const pageOf = q => /^https?:\/\//i.test(q) && ['SoundCloud', 'YouTube'].includes(songSite(q)) ? q : null;
export async function fromPage(link) {
  const u = new URL(link); if (/youtube\.com$/.test(u.hostname) && /^\/@[^/]+\/?$/.test(u.pathname)) u.pathname = u.pathname.replace(/\/?$/, '/videos'); if (/soundcloud\.com$/.test(u.hostname) && /^\/[^/]+\/?$/.test(u.pathname)) u.pathname = u.pathname.replace(/\/?$/, '/tracks'); /* their own uploads, not what they reposted */ const l = (await net.list(u.href, 60)).filter(e => e.title); if (!l.length) throw new Error('I can\'t read a list of songs there. An artist\'s page works best'); return l.filter(e => e.title && !(e.duration && (e.duration < 40 || e.duration > 600))).map(e => { const who = String(e.artist || e.uploader || e.channel || '').replace(/ - Topic$/, ''), n = named(e.title + '.x', ''); return { title: n.title, artist: n.artist || who, url: 'page:' + e.url, cover: null }; });
}
export async function loadPage(url, out) { const s = await sound(url); try { return await piece(s.file, out); } finally { await fsp.rm(s.dir, { recursive: true, force: true }).catch(() => { }); } }
