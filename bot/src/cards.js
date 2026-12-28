// bear's moving cards: someone's picture as latte art, as a little cookie person walking into the café, on a record…
import { Worker } from 'node:worker_threads';
import { AttachmentBuilder, MessageFlags } from 'discord.js';
import { pixels } from './glow.js';
import { plain } from './pixel.js';
import { pick } from './util.js';
import { log } from './log.js';

const N = 160, NOBODY = (() => { // a cookie, for when there is no picture
  const px = new Uint8Array(N * N * 3); for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) { const x = X * 64 / N, y = Y * 64 / N, eye = y > 26 && y < 36 && (x > 18 && x < 26 || x > 38 && x < 46), mouth = y > 40 && y < 44 && x > 26 && x < 38, chip = [[14, 14], [46, 10], [54, 46], [12, 50], [32, 56]].some(([a, b]) => Math.hypot(x - a, y - b) < 5); px.set(eye || mouth ? [51, 25, 26] : chip ? [106, 59, 37] : [240, 180, 108], (Y * N + X) * 3); } return px;
})();
let line = Promise.resolve(), waiting = 0;
function draw(name, words, face) {
  return new Promise((yes, no) => { const w = new Worker(new URL('./pixel-worker.js', import.meta.url), { workerData: { name, words, face }, resourceLimits: { maxOldGenerationSizeMb: 128 } }), t = setTimeout(() => { w.terminate(); no(new Error('too slow')); }, 15e3); w.once('message', b => { clearTimeout(t); yes(Buffer.from(b)); w.terminate(); }); w.once('error', e => { clearTimeout(t); no(e); }); });
}
/** a moving picture as a file, or null (then the message goes out without one). One at a time, and never a long queue. */
export async function card(name, user, words, other = null) {
  if (waiting >= 4) return null; waiting++;
  const job = line.then(async () => {
    const look = async u => { const url = u?.displayAvatarURL?.({ extension: 'png', forceStatic: true, size: 256 }); return (url && await pixels(url, N).catch(() => null)) || NOBODY; }, px = await look(user), px2 = other ? await look(other) : null;
    return new AttachmentBuilder(await draw(name, Object.fromEntries(Object.entries(words).map(([k, v]) => [k, v ? plain(v) : ''])), { n: N, px, px2 }), { name: name + '.gif', description: `${plain(words.name || words.line || words.sign, 'bear')}, drawn in pixels` });
  }).catch(e => { log.warn('[cards]', e.message); return null; }).finally(() => { waiting--; });
  line = job; return job;
}
export const nameOf = (u, m) => plain(m?.displayName || u.globalName || u.username, u.username);

/** which café it is: snow in winter, daylight during the day, rain on other nights */
export const cafe = (d = new Date()) => [11, 0, 1].includes(d.getMonth()) ? 'welcome_cafe_snow' : d.getHours() > 6 && d.getHours() < 19 ? 'welcome_cafe_day' : 'welcome_cafe_rain';
const last = new Map();
export function welcomeCard(user, name, { count, guild, style } = {}) { // one short line and the name, nothing else
  const all = ['latte', 'cafe', 'record'], s = all.includes(style) ? style : pick(all.filter(x => x !== last.get(guild))); last.set(guild, s);
  if (s === 'cafe') return card(cafe(), user, { hi: pick(['fresh in today', 'welcome!', 'hello hello', 'come on in']), name });
  if (s === 'record') return card('welcome_record', user, { top: pick(['now playing', 'new track', 'just dropped']), name });
  return card('welcome_latte', user, { top: count ? `order no. ${count}` : 'fresh latte', name });
}
export const goodbyeCard = (user, name) => card('goodbye', user, { hi: pick(['come back soon', 'bye bye', 'see you!', 'take care']), name });
export const levelCard = (user, name, level) => card('level', user, { level: `level ${level}`, before: `level ${Math.max(0, level - 1)}`, name });
export const boostCard = (user, name, top = 'thank you!') => card('boost', user, { top, name });
export const rankCard = (user, name, r) => card('rank', user, { name, level: `level ${r.level}`, place: `#${r.place}`, xp: r.xp, bar: String(r.part) });
/** two people: ship, hug, pat, boop, slap */
export const pairCard = (what, a, b, na, nb, words = {}) => card('pair_' + what, a, { a: na, b: nb, ...words }, b);
export const doorCard = shop => card('verify', null, { top: 'welcome to', sign: shop });
export const birthdayCard = (user, name) => card('birthday', user, { top: 'happy birthday', name });

/** a message in bear's box: text, the picture, buttons */
export const boxed = (text, file, { rows = [], users = [], small, accent = 0xff8fc0, top = false } = {}) => ({
  flags: MessageFlags.IsComponentsV2, files: file ? [file] : [], allowedMentions: { users },
  components: [{ type: 17, accent_color: accent, components: [...(top ? [] : [{ type: 10, content: text }]), ...(file ? [{ type: 12, items: [{ media: { url: 'attachment://' + file.name } }] }] : []), ...(top ? [{ type: 10, content: text }] : []), ...(small ? [{ type: 10, content: '-# ' + small }] : []), ...rows] }],
});
