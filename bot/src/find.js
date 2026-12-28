// Which song does somebody mean? Deezer's open catalogue (no key) knows title, artist, length and the real cover. bear uses that to
// find the right upload instead of the first one: not the live version, not a sped-up copy, not a cover band.
export const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/['’`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const seen = new Map();
async function ask(path, ms = 3500) {
  const old = seen.get(path); if (old && Date.now() - old.at < 3600e3) return old.j;
  try { const r = await fetch('https://api.deezer.com/' + path, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(ms) }); if (!r.ok) return null; const j = await r.json(); if (j?.error) return null; if (seen.size > 400) seen.clear(); seen.set(path, { at: Date.now(), j }); return j; } catch { return null; }
}
const shape = t => t?.title && t.artist?.name ? { id: t.id, title: t.title, artist: t.artist.name, album: t.album?.title || '', duration: +t.duration || 0, cover: /^https:\/\/[a-z0-9.-]+\.dzcdn\.net\//.test(t.album?.cover_xl || t.album?.cover_big || '') ? t.album.cover_xl || t.album.cover_big : null } : null;
export async function songsLike(q, n = 20, ms) { const seenT = new Set(); return ((await ask(`search?limit=${n}&q=${encodeURIComponent(q)}`, ms))?.data || []).map(shape).filter(t => { if (!t) return false; const k = norm(t.title + t.artist); if (seenT.has(k)) return false; seenT.add(k); return true; }); }
export const songById = async id => /^\d{1,15}$/.test(id) ? shape(await ask('track/' + id)) : null;
/** the song they typed, only when every word they typed is in its title or artist (so an unreleased song isn't swapped for another) */
export async function meant(q) {
  const words = norm(q).split(' ').filter(w => !['by', 'and', 'feat', 'ft', 'the', 'song', 'audio', 'official'].includes(w)); if (!words.length) return null;
  return (await songsLike(q, 10)).find(t => { const has = ` ${norm(t.title + ' ' + t.artist)} `; return words.every(w => has.includes(` ${w} `)); }) || null;
}

/* ---- the best upload of a list ---- */
const OTHER = /\b(live|cover(?:ed)?|sped ?up|speed ?up|slowed|reverb|nightcore|8d|karaoke|instrumental|reaction|reacts?|remix|mashup|bass ?boosted|boosted|loop(?:ed)?|\d+ ?hours?|tutorial|lesson|how to|type beat|drum ?less|acapella|a cappella|snippet|preview|teaser|trailer|parody|chipmunk|tiktok version|clean|radio edit|concert|behind the scenes|interview|phonk|extended)\b/g;
export function score(e, q, want = null) {
  const title = norm(e.title), who = norm(e.channel || e.uploader), all = ` ${title} ${who} `, asked = ` ${norm(q)} ${want ? norm(want.title) : ''} `; let s = 0;
  const words = [...new Set(norm(want ? `${want.artist} ${want.title}` : q).split(' ').filter(Boolean))]; s -= 40 * words.filter(w => !all.includes(` ${w} `)).length / Math.max(1, words.length);
  for (const [w] of title.matchAll(OTHER)) if (!asked.includes(` ${w} `)) s -= 14;
  if (/ topic$/.test(who)) s += 9; if (/\bofficial audio\b/.test(title)) s += 7; else if (/\baudio\b/.test(title)) s += 3; if (/\b(official )?(music )?video\b/.test(title)) s -= 2; // a video often has talking or a pause in it
  if (want) { const a = norm(want.artist); if (who.replace(/ topic$| vevo$|vevo$/g, '').replace(/ /g, '') === a.replace(/ /g, '')) s += 6; if (want.duration && e.duration) { const off = Math.abs(e.duration - want.duration); s += off <= 2 ? 8 : off <= 6 ? 4 : off <= 20 ? -3 : -12; } }
  if (e.duration && (e.duration < 45 || e.duration > 900)) s -= 10; if (e.view_count > 0) s += Math.min(4, Math.log10(e.view_count) / 2); return s;
}
export const best = (list, q, want) => list.map((e, i) => ({ e, s: score(e, q, want) - i * .6 })).sort((a, b) => b.s - a.s);
