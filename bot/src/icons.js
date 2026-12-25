// bear's own little icons: the pictures in assets/icons are uploaded once to bear's application on Discord ("application
// emojis"), so they work in every server. Until that has worked, normal emojis are used instead. Two more kinds are made when
// they're needed: people's profile pictures (the small round one in front of a name) and the bar in the colour of a cover.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT } from './config.js';
import { log } from './log.js';
import { roundPicture, barPiece } from './glow.js';

const DIR = path.join(ROOT, 'assets', 'icons'), ids = new Map(), FACES = 400; // Discord allows 2000 of these
const PLAIN = { play: '▶️', pause: '⏸️', next: '⏭️', back: '⏮️', stop: '⏹️', loop: '🔁', loopall: '🔁', loopone: '🔂', trash: '🗑️', ok: '✅', no: '❌' };
let app = null; const making = new Map();
export const icon = n => ids.has(n) ? { id: ids.get(n), name: 'bear_' + n } : { name: PLAIN[n] };
const inline = n => `<:bear_${n}:${ids.get(n)}>`;
export const sign = n => ids.has(n) ? inline(n) : PLAIN[n];

export async function loadIcons(client) {
  let names; try { names = fs.readdirSync(DIR).filter(f => f.endsWith('.png')).map(f => f.slice(0, -4)); } catch { return; }
  try {
    const have = await client.application.emojis.fetch(); let n = 0; app = client.application;
    for (const e of have.values()) if (e.name?.startsWith('bear_')) ids.set(e.name.slice(5), e.id);
    for (const k of names) if (!ids.has(k)) { ids.set(k, (await app.emojis.create({ attachment: path.join(DIR, k + '.png'), name: 'bear_' + k })).id); n++; }
    if (n) log.ok(`${n} icons sent to Discord`);
  } catch (e) { log.warn('bear\'s icons didn\'t work, using normal emojis:', e.message); }
}
const within = (p, ms) => Promise.race([p, new Promise(r => { setTimeout(() => r(null), ms).unref?.(); })]);
function make(name, draw) { // once, also when two people ask at the same moment
  if (ids.has(name)) return Promise.resolve(true); if (!app) return Promise.resolve(false);
  if (!making.has(name)) making.set(name, (async () => { try { const buf = await draw(); if (!buf) return false; ids.set(name, (await app.emojis.create({ attachment: buf, name: 'bear_' + name })).id); return true; } catch (e) { log.info('[icons]', e.message); return false; } finally { making.delete(name); } })());
  return making.get(name);
}
// every colour of the bar, slowly in the background: Discord lets bear send only a few pictures at once
export async function allColours() { for (const hue of ['w', ...Array.from({ length: 12 }, (_, k) => k * 30)]) for (const p of PIECES) if (!ids.has(`${p}_${hue}`)) { await make(`${p}_${hue}`, () => barPiece(p, hue)); await new Promise(r => { setTimeout(r, 1500).unref?.(); }); } }
// a profile picture as a small round emoji, or '' if that takes too long (it's there the next time)
export async function face(url, ms = 1400) {
  if (!url || !app) return ''; const n = 'p_' + crypto.createHash('sha1').update(url.replace(/\?.*$/, '')).digest('hex').slice(0, 16);
  if (!ids.has(n)) {
    const old = [...ids.keys()].filter(k => k.startsWith('p_')); if (old.length >= FACES) for (const k of old.slice(0, 50)) { const id = ids.get(k); ids.delete(k); app.emojis.delete(id).catch(() => { }); }
    await within(make(n, () => roundPicture(url)), ms);
  }
  return ids.has(n) ? inline(n) + ' ' : '';
}
// a progress bar: at = 0…1. hue: 0…330 in steps of 30, 'w' = white, nothing = pink
const PIECES = ['b1f', 'b1k', 'b2f', 'b2k', 'b3k'], GREY = ['b2e', 'b3e'];
export async function barColour(hue, ms = 2500) { if (hue == null || !app) return null; const all = Promise.all(PIECES.map(p => make(`${p}_${hue}`, () => barPiece(p, hue)))); await within(all, ms); return PIECES.every(p => ids.has(`${p}_${hue}`)) ? hue : null; }
export function bar(at, n = 11, hue = null) {
  const k = Math.max(0, Math.min(n - 1, Math.floor((at || 0) * n))), own = hue != null && PIECES.every(p => ids.has(`${p}_${hue}`)) ? '_' + hue : '';
  if (![...PIECES, ...GREY].every(x => ids.has(x))) return '━'.repeat(k) + '●' + '─'.repeat(n - 1 - k);
  return Array.from({ length: n }, (_, i) => { const p = (i === 0 ? 'b1' : i === n - 1 ? 'b3' : 'b2') + (i < k ? 'f' : i === k ? 'k' : 'e'); return inline(p + (p.endsWith('e') ? '' : own)); }).join('');
}
