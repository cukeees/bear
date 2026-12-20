// The Brew library on this PC: bear indexes your music folders (BREW_MUSIC_DIRS) so /play can find any song by name.
import fs from 'node:fs/promises';
import path from 'node:path';
import { parseFile } from 'music-metadata';
import { db } from './db.js';
import { config } from './config.js';
import { log } from './log.js';

export const AUDIO = new Set(['.mp3', '.m4a', '.flac', '.wav', '.ogg', '.opus', '.aac', '.wma', '.aiff', '.aif', '.alac', '.webm', '.mka']);
let scanning = false;
export const libState = { count: 0, at: 0, scanning: false };

async function* walk(dir, depth = 0) {
  if (depth > 12) return;
  let items; try { items = await fs.readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const d of items) {
    if (d.name.startsWith('.') || d.name === '$RECYCLE.BIN' || d.name === 'System Volume Information') continue;
    const p = path.join(dir, d.name);
    if (d.isDirectory()) yield* walk(p, depth + 1);
    else if (AUDIO.has(path.extname(d.name).toLowerCase())) yield p;
  }
}
export async function tagsOf(file) {
  try {
    const m = await parseFile(file, { duration: true, skipCovers: true });
    return { title: m.common.title || null, artist: m.common.artist || m.common.albumartist || null, album: m.common.album || null, duration: m.format.duration || 0 };
  } catch { return { title: null, artist: null, album: null, duration: 0 }; }
}
function guessFromName(file) { // "Artist - Title.mp3"
  const base = path.basename(file, path.extname(file)).replace(/^\d{1,3}[\s.\-_]+/, '');
  const m = base.split(' - '); return m.length >= 2 ? { artist: m[0].trim(), title: m.slice(1).join(' - ').trim() } : { artist: null, title: base };
}

export async function scanLibrary() {
  if (scanning || !config.brewDirs.length) return libState;
  scanning = libState.scanning = true;
  const t0 = Date.now(), seen = new Set(); let added = 0;
  try {
    for (const dir of config.brewDirs) {
      for await (const file of walk(dir)) {
        seen.add(file);
        let st; try { st = await fs.stat(file); } catch { continue; }
        const row = db.get('SELECT mtime, size FROM brew_tracks WHERE path = ?', file);
        if (row && row.mtime === Math.floor(st.mtimeMs) && row.size === st.size) continue;
        const t = await tagsOf(file), g = guessFromName(file);
        const title = t.title || g.title, artist = t.artist || g.artist || '';
        db.run('INSERT INTO brew_tracks (path, title, artist, album, duration, mtime, size, search) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (path) DO UPDATE SET title = excluded.title, artist = excluded.artist, album = excluded.album, duration = excluded.duration, mtime = excluded.mtime, size = excluded.size, search = excluded.search',
          file, title, artist, t.album || '', t.duration, Math.floor(st.mtimeMs), st.size, `${title} ${artist} ${t.album || ''} ${path.basename(file)}`.toLowerCase());
        added++;
      }
    }
    // forget files that are gone
    const all = db.all('SELECT path FROM brew_tracks');
    for (const r of all) if (!seen.has(r.path) && config.brewDirs.some(d => r.path.startsWith(d))) db.run('DELETE FROM brew_tracks WHERE path = ?', r.path);
    libState.count = db.get('SELECT COUNT(*) AS n FROM brew_tracks').n; libState.at = Date.now();
    log.ok(`[brew] library: ${libState.count} songs (${added} new or changed) in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  } catch (e) { log.error('[brew] library scan failed', e); }
  scanning = libState.scanning = false;
  return libState;
}
export function searchLibrary(q, limit = 25) {
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
  if (!words.length) return db.all('SELECT rowid AS id, * FROM brew_tracks ORDER BY RANDOM() LIMIT ?', limit);
  return db.all(`SELECT rowid AS id, * FROM brew_tracks WHERE ${words.map(() => 'search LIKE ?').join(' AND ')} ORDER BY (title LIKE ?) DESC, artist, album, title LIMIT ?`, ...words.map(w => `%${w}%`), `${words.join(' ')}%`, limit);
}
export const libTrack = id => db.get('SELECT rowid AS id, * FROM brew_tracks WHERE rowid = ?', +id);
export const libAlbum = (album, artist) => db.all('SELECT rowid AS id, * FROM brew_tracks WHERE album = ? AND (? = \'\' OR artist = ?) ORDER BY path', album, artist || '', artist || '');
export const libArtist = artist => db.all('SELECT rowid AS id, * FROM brew_tracks WHERE artist = ? COLLATE NOCASE ORDER BY album, path', artist);
export const libCount = () => db.get('SELECT COUNT(*) AS n FROM brew_tracks').n;
