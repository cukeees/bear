// A cover for a song that came without one (or with an address that doesn't answer anymore): looked up by title and artist, first on
// Deezer, then at Apple. Both are open to everyone, no key. Only taken when the artist is the same one.
const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const plainTitle = t => String(t || '').replace(/\s*[([][^)\]]*[)\]]/g, '').replace(/\s+(?:feat|ft|prod)\.? .*$/i, '').trim() || String(t || '');
const people = a => String(a || '').split(/\s*(?:,|&|\/|;| x | feat\.? | ft\.? | with )\s*/i).map(norm).filter(Boolean);
const seen = new Map(), ask = async u => { const r = await fetch(u, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(4000) }); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); if (j?.error) throw new Error('asked too often'); return j; };
export async function coverFor(title, artist) {
  const t = plainTitle(title), who = people(artist); if (!norm(t) || !who.length) return null;
  const key = who[0] + '|' + norm(t), old = seen.get(key); if (old && Date.now() - old.at < (old.url ? 7 : .25) * 864e5) return old.url;
  const q = encodeURIComponent(`${String(artist).split(/\s*[,&;/]\s*/)[0]} ${t}`), same = (a, b) => people(a).some(x => who.includes(x)) && (norm(plainTitle(b)) === norm(t) || norm(b).startsWith(norm(t)));
  let url = null, sure = true; // sure: both really answered. "Not found" is only remembered then, never because a site was busy
  try { const h = ((await ask('https://api.deezer.com/search?limit=15&q=' + q))?.data || []).find(d => same(d?.artist?.name, d?.title)); const c = h?.album?.cover_xl || h?.album?.cover_big; if (/^https:\/\/[a-z0-9.-]+\.dzcdn\.net\//.test(c || '')) url = c; } catch { sure = false; }
  if (!url) try { const h = ((await ask('https://itunes.apple.com/search?entity=song&limit=15&term=' + q))?.results || []).find(d => same(d?.artistName, d?.trackName)), c = h?.artworkUrl100; if (/^https:\/\/[a-z0-9.-]+\.mzstatic\.com\//.test(c || '')) url = c.replace(/\/\d+x\d+bb\./, '/1000x1000bb.'); } catch { sure = false; }
  if (seen.size > 500) seen.clear(); if (url || sure) seen.set(key, { url, at: Date.now() }); return url;
}
