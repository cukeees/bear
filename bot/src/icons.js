// bear's own little icons: the pictures in assets/icons are uploaded once to bear's application on Discord ("application
// emojis"), so they work in every server. Until that has worked, normal emojis are used instead.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './config.js';
import { log } from './log.js';

const DIR = path.join(ROOT, 'assets', 'icons'), ids = new Map();
const PLAIN = { play: '▶️', pause: '⏸️', next: '⏭️', back: '⏮️', stop: '⏹️', loop: '🔁', loopall: '🔁', loopone: '🔂', trash: '🗑️' };
export const icon = n => ids.has(n) ? { id: ids.get(n), name: 'bear_' + n } : { name: PLAIN[n] };
const inline = n => `<:bear_${n}:${ids.get(n)}>`;

export async function loadIcons(client) {
  let names; try { names = fs.readdirSync(DIR).filter(f => f.endsWith('.png')).map(f => f.slice(0, -4)); } catch { return; }
  try {
    const have = await client.application.emojis.fetch(); let n = 0;
    for (const k of names) {
      let e = have.find(x => x.name === 'bear_' + k);
      if (!e) { e = await client.application.emojis.create({ attachment: path.join(DIR, k + '.png'), name: 'bear_' + k }); n++; }
      ids.set(k, e.id);
    }
    if (n) log.ok(`${n} icons sent to Discord`);
  } catch (e) { log.warn('bear\'s icons didn\'t work, using normal emojis:', e.message); }
}
// a progress bar: at = 0…1
export function bar(at, n = 11) {
  const k = Math.max(0, Math.min(n - 1, Math.floor((at || 0) * n)));
  if (!['b1f', 'b1k', 'b2f', 'b2k', 'b2e', 'b3k', 'b3e'].every(x => ids.has(x))) return '━'.repeat(k) + '●' + '─'.repeat(n - 1 - k);
  return Array.from({ length: n }, (_, i) => inline((i === 0 ? 'b1' : i === n - 1 ? 'b3' : 'b2') + (i < k ? 'f' : i === k ? 'k' : 'e'))).join('');
}
