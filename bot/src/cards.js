// bear's moving pixel cards: someone's picture as latte art, as a little cookie person walking into the café, on a record…
import { Worker } from 'node:worker_threads';
import { AttachmentBuilder, MessageFlags } from 'discord.js';
import { pixels } from './glow.js';
import { plain } from './pixel.js';
import { pick } from './util.js';
import { log } from './log.js';

const N = 64, NOBODY = (() => { // a cookie, for when there is no picture
  const px = new Uint8Array(N * N * 3); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const eye = y > 26 && y < 36 && (x > 18 && x < 26 || x > 38 && x < 46), mouth = y > 40 && y < 44 && x > 26 && x < 38, chip = [[14, 14], [46, 10], [54, 46], [12, 50], [32, 56]].some(([a, b]) => Math.hypot(x - a, y - b) < 5); px.set(eye || mouth ? [51, 25, 26] : chip ? [106, 59, 37] : [240, 180, 108], (y * N + x) * 3); } return px;
})();
let line = Promise.resolve(), waiting = 0;
function draw(name, words, face) {
  return new Promise((yes, no) => { const w = new Worker(new URL('./pixel-worker.js', import.meta.url), { workerData: { name, words, face }, resourceLimits: { maxOldGenerationSizeMb: 128 } }), t = setTimeout(() => { w.terminate(); no(new Error('too slow')); }, 15e3); w.once('message', b => { clearTimeout(t); yes(Buffer.from(b)); w.terminate(); }); w.once('error', e => { clearTimeout(t); no(e); }); });
}
/** a moving picture as a file, or null (then the message goes out without one). One at a time, and never a long queue. */
export async function card(name, user, words, other = null) {
  if (waiting >= 4) return null; waiting++;
  const job = line.then(async () => {
    const look = async u => { const url = u?.displayAvatarURL?.({ extension: 'png', forceStatic: true, size: 128 }); return (url && await pixels(url, N).catch(() => null)) || NOBODY; }, px = await look(user), px2 = other ? await look(other) : null;
    return new AttachmentBuilder(await draw(name, Object.fromEntries(Object.entries(words).map(([k, v]) => [k, v ? plain(v) : ''])), { n: N, px, px2 }), { name: name + '.gif', description: `${plain(words.name || words.line, 'bear')}, drawn in pixels` });
  }).catch(e => { log.warn('[cards]', e.message); return null; }).finally(() => { waiting--; });
  line = job; return job;
}
export const nameOf = (u, m) => plain(m?.displayName || u.globalName || u.username, u.username);

/** which café it is: snow in winter, daylight during the day, rain on other nights */
export const cafe = (d = new Date()) => [11, 0, 1].includes(d.getMonth()) ? 'welcome_cafe_snow' : d.getHours() > 6 && d.getHours() < 19 ? 'welcome_cafe_day' : 'welcome_cafe_rain';
const last = new Map();
export function welcomeCard(user, name, { server, count, guild, style } = {}) {
  const all = ['latte', 'cafe', 'record'], s = all.includes(style) ? style : pick(all.filter(x => x !== last.get(guild))); last.set(guild, s); const d = new Date();
  if (s === 'cafe') return card(cafe(d), user, { hi: pick(['now serving', 'fresh in today', 'table ready for', 'hello hello', 'look who it is']), name });
  if (s === 'record') return card('welcome_record', user, { top: count ? `now playing · track ${count}` : 'now playing', name });
  const [l1, l2] = pick([['1x warm welcome', '1x cookie (free)'], ['1x big hug', '1x window seat'], ['2x extra foam', '1x comfy chair'], ['1x hello', '3x sprinkles'], ['1x good vibes', '1x soft blanket']]);
  return card('welcome_latte', user, { shop: server || 'bear\'s café', date: `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`, name, order: count ? `order no. ${count}` : 'new order', l1, l2, bye: pick(['enjoy!', 'for you!', 'so sweet!', 'thank you!']) });
}
export const goodbyeCard = (user, name) => card('goodbye', user, { hi: pick(['come back soon', 'bye bye', 'see you around', 'take care']), name });
const SWEET = [[50, 'on top of the world'], [40, 'covered in honey'], [30, 'cherry on top'], [20, 'deep in the cocoa'], [15, 'smooth like caramel'], [10, 'a bit of cinnamon'], [5, 'sweet like sugar'], [0, 'one step higher']];
export const levelCard = (user, name, level, role) => card('level', user, { top: 'level', level: String(level), before: String(Math.max(0, level - 1)), name, line: role ? `new role: ${role}` : SWEET.find(x => level >= x[0])[1] });
export const boostCard = (user, name, count) => card('boost', user, { top: 'extra sprinkles for', name, line: 'thanks for the boost!', line2: count ? `boost no. ${count}` : '' });
export const rankCard = (user, name, r) => card('rank', user, { name, level: `level ${r.level}`, place: `#${r.place}`, xp: r.xp, bar: String(r.part) });
/** two people: ship, hug, pat, boop, slap */
export const pairCard = (what, a, b, na, nb, words = {}) => card('pair_' + what, a, { a: na, b: nb, ...words }, b);
export const doorCard = shop => card('verify', null, { sign: shop, name: 'bear' });
export const birthdayCard = (user, name) => card('birthday', user, { top: 'happy birthday', name });

/** a message in bear's box: text, the picture, buttons */
export const boxed = (text, file, { rows = [], users = [], small, accent = 0xff8fc0 } = {}) => ({
  flags: MessageFlags.IsComponentsV2, files: file ? [file] : [], allowedMentions: { users },
  components: [{ type: 17, accent_color: accent, components: [{ type: 10, content: text }, ...(file ? [{ type: 12, items: [{ media: { url: 'attachment://' + file.name } }] }] : []), ...(small ? [{ type: 10, content: '-# ' + small }] : []), ...rows] }],
});
