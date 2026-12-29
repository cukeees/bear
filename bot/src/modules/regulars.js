// Things bear does by itself, each one switched on with /auto: a question when the chat is quiet, the song of the week, a list of
// who is listening right now, a summary for the owner on Mondays, and a nudge when a ticket or report waits for an answer.
import { SlashCommandBuilder as S, PermissionFlagsBits as P, ChannelType } from 'discord.js';
import { B } from '../bear.js';
import { db, settings, update, DAY } from '../db.js';
import { embed, ok, fail, say, cut, esc, ts, num, COLOR } from '../util.js';
import { log } from '../log.js';
import { boxed } from '../cards.js';
import { QUESTIONS } from '../questions.js';
import { add } from './economy.js';
import { brewActivity } from './brew.js';
import { AUDIO } from '../library.js';
import { signWithLive, dropLive, live } from './server.js';

const HOUR = 3600e3, D = 24 * HOUR, FIRE = '🔥', PRIZE = 500;
const auto = g => settings(g).auto, chan = (g, id) => { const c = id && g.channels.cache.get(id); return c?.isTextBased?.() ? c : null; };
// the clock on his wall, wherever the bot is hosted
const TZ = process.env.BEAR_TZ || 'Europe/Zurich', fmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
export function wall(ms) { const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map(x => [x.type, x.value])); return { day: `${p.year}-${p.month}-${p.day}`, hour: +p.hour, dow: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday) + 1 }; }
const plain = m => (m.components || []).map(x => x.toJSON?.() ?? x);
const texts = l => (l || []).flatMap(x => [x.type === 10 ? x.content : '', texts(x.components)]).filter(Boolean).join('\n');

/* ---- question of the day: between 15 and 21, only when nobody has written for three hours ---- */
export async function question(g, now) {
  const c = chan(g, auto(g).question), w = wall(now), k = 'question:' + g.id, s = db.kvGet(k, { left: [] }); if (!c || w.hour < 15 || w.hour > 20 || s.day === w.day) return false;
  const ms = [...(await c.messages.fetch({ limit: 30 })).values()], people = ms.filter(m => !m.author?.bot), last = Math.max(0, ...people.map(m => m.createdTimestamp || 0));
  if (now - last < 3 * HOUR) return false;
  if (s.message && s.channel === c.id && last < (s.at || 0)) await c.messages.fetch(s.message).then(m => m.delete()).catch(() => { }); // nobody answered the last one: they don't pile up
  if (!s.left?.length) { s.left = QUESTIONS.map((_, i) => i); for (let i = s.left.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [s.left[i], s.left[j]] = [s.left[j], s.left[i]]; } }
  const q = QUESTIONS[s.left.pop()] || QUESTIONS[0], m = await c.send(boxed(`### 💭 ${q}`, null, { small: 'question of the day' }));
  db.kvSet(k, { ...s, day: w.day, at: now, message: m.id, channel: c.id }); return true;
}

/* ---- song of the week: Monday noon to Sunday 19:00 ---- */
const SONG = /https?:\/\/(?:[a-z0-9-]+\.)*(?:spotify\.com|spotify\.link|youtube\.com|youtu\.be|soundcloud\.com|music\.apple\.com|deezer\.com|deezer\.page\.link|tidal\.com|bandcamp\.com)\/\S+/i;
/** a file with sound. (1.13) Discord doesn't say "audio" for every m4a, so the name counts too. A voice message isn't a song */
const isSound = a => !a.waveform && (/^audio\//.test(a.contentType || '') || AUDIO.has((String(a.name || '').match(/\.\w+$/) || [''])[0].toLowerCase()) && !/^video\/webm/.test(a.contentType || ''));
export const isSong = m => SONG.test(m.content || '') || [...(m.attachments?.values?.() || [])].some(isSound);
const weekOf = g => db.kvGet('week:' + g.id, null);
export async function weekStart(g, now) {
  const c = chan(g, auto(g).songs), w = wall(now), old = weekOf(g); if (!c || old?.open || w.dow > 4 || w.hour < 12 || w.hour > 21) return false;
  let ends = Math.ceil(now / HOUR) * HOUR; while (wall(ends).dow !== 7 || wall(ends).hour !== 19) ends += HOUR;
  const m = await c.send(boxed(`### 🏆 song of the week\npost a song you love: a link, a file or \`/np\`\npress ${FIRE} on the ones you like. your own ${FIRE} doesn't count\n\nthe song with the most ${FIRE} wins **${PRIZE} 🍪** ${ts(ends)}`, null));
  db.kvSet('week:' + g.id, { open: true, channel: c.id, started: now, ends, message: m.id, entries: [], last: old?.winner || null }); return true;
}
/** a message that is a song joins by itself. np: bear's own /np card, voted on with its buttons */
export async function entry(g, channelId, id, user, np, m) {
  const w = weekOf(g); if (!w?.open || w.channel !== channelId || Date.now() > w.ends || w.entries.some(e => e.id === id) || w.entries.filter(e => e.user === user).length >= 10 || w.entries.length >= 300) return false;
  w.entries.push({ id, user, np: np ? 1 : 0 }); db.kvSet('week:' + g.id, w); if (m) await m.react(FIRE).catch(() => { }); return true;
}
// (1.13) songs that were posted while bear was off (or that it didn't recognize) join later. Once after every start
const caught = new Set();
export async function weekCatchUp(g) {
  const w = weekOf(g), c = w?.open && chan(g, w.channel); if (!c || caught.has(w.message) || Date.now() > w.ends) return 0; const ms = [...(await c.messages.fetch({ limit: 100 })).values()]; caught.add(w.message); let n = 0;
  for (const m of ms.reverse()) if (!m.author?.bot && !m.system && !m.webhookId && m.createdTimestamp > w.started && isSong(m) && await entry(g, c.id, m.id, m.author.id, false, m)) n++;
  if (n) log.info(`[auto] song of the week: ${n} more joined`); return n;
}
async function votes(c, e) {
  const m = await c.messages.fetch({ message: e.id, force: true }).catch(() => null); if (!m) return null;
  if (e.np) return { m, n: db.get("SELECT COUNT(*) AS n FROM npvotes WHERE message = ? AND v = 'f' AND user != ?", e.id, e.user).n };
  const r = m.reactions?.cache?.get(FIRE); if (!r) return { m, n: 0 }; const u = await r.users.fetch().catch(() => null); return { m, n: u ? [...u.values()].filter(x => !x.bot && x.id !== e.user && x.id !== B.client.user.id).length : 0 };
}
const songName = (m, np) => { if (np) { const t = texts(plain(m)).match(/### (.+)\n(.+)/); if (t) return t[1].replace(/\\/g, ''); } const f = [...(m.attachments?.values?.() || [])][0]; return m.embeds?.[0]?.title || f?.title || f?.name?.replace(/\.\w+$/, '').replace(/_/g, ' ') || 'this song'; };
export async function weekEnd(g, now) {
  const w = weekOf(g); if (!w?.open || now < w.ends) return false; const c = chan(g, w.channel); w.open = false;
  if (!c || !auto(g).songs) { db.kvSet('week:' + g.id, w); return false; }
  const all = []; for (const e of w.entries) { const v = await votes(c, e); if (v?.n) all.push({ ...e, ...v }); } all.sort((a, b) => b.n - a.n); // the same number: the older one
  const best = []; for (const x of all) if (!best.some(y => y.user === x.user)) best.push(x); const [a, ...rest] = best;
  const link = x => `[${esc(cut(songName(x.m, x.np), 90)).replace(/[[\]]/g, '')}](https://discord.com/channels/${g.id}/${c.id}/${x.id})`, cookies = settings(g).economy.enabled;
  if (!a) { db.kvSet('week:' + g.id, w); if (w.entries.length) await c.send(boxed(`### 🏆 song of the week\nnobody pressed ${FIRE} this time, so there is no winner. a new round starts on Monday`, null)); return true; }
  w.winner = { user: a.user, name: cut(songName(a.m, a.np), 90), n: a.n, id: a.id }; db.kvSet('week:' + g.id, w); if (cookies) add(g.id, a.user, PRIZE);
  await c.send(boxed(`### 🏆 song of the week\n<@${a.user}> wins with ${link(a)} · ${a.n} ${FIRE}${cookies ? `\n+${PRIZE} 🍪` : ''}${rest.length ? '\n\n' + rest.slice(0, 2).map((x, i) => `**${i + 2}.** ${link(x)} · ${x.n} ${FIRE}`).join('\n') : ''}`, null, { users: [a.user], small: 'a new round starts on Monday' })); return true;
}

/* ---- live: who is listening right now. Only what people show in their Discord status anyway ---- */
export function listeners(g) {
  const out = []; for (const p of g.presences?.cache?.values() || []) { const a = brewActivity({ presence: p }); if (a?.title) out.push({ ...a, user: p.userId }); } return out.sort((a, b) => (a.user < b.user ? -1 : 1));
}
export function liveView(g, pictures = true) {
  const all = listeners(g), w = weekOf(g), one = u => esc(cut(g.members.cache.get(u)?.displayName || 'someone', 40)), k = x => `${x.title}|${x.artist || ''}`.toLowerCase(), l = []; // (1.13) the same song at the same time: one line, both names
  for (const x of all) { const y = l.find(z => k(z) === k(x)); if (y) { y.users.push(x.user); y.cover ||= x.cover; } else l.push({ ...x, users: [x.user] }); }
  const name = x => x.users.length > 1 ? `${x.users.slice(0, 3).map(one).join(', ')}${x.users.length > 3 ? ` and ${x.users.length - 3} more` : ''} · same song 💗` : one(x.user), line = x => `**${esc(cut(x.title, 80))}**${x.artist ? ` · ${esc(cut(x.artist, 60))}` : ''}\n-# ${name(x)}`, t = content => ({ type: 10, content });
  const rows = l.slice(0, 8).map(x => pictures && /^https:/.test(x.cover || '') ? { type: 9, components: [t(line(x))], accessory: { type: 11, media: { url: x.cover } } } : t(line(x)));
  const parts = [t(`### 🎧 listening right now${all.length ? ` · ${all.length}` : ''}`), ...(rows.length ? rows : [t('nobody at the moment. put something on and you\'re in here\n-# Brew shows up when it\'s in your Discord status')]), ...(l.length > 8 ? [t(`-# and ${l.length - 8} more`)] : [])];
  if (w?.open && w.channel === auto(g).live) parts.push(t(`🏆 song of the week: **${w.entries.length}** ${w.entries.length === 1 ? 'song' : 'songs'} so far, ends ${ts(w.ends)}`));
  return { flags: 32768, components: [{ type: 17, accent_color: COLOR.pink, components: parts }], allowedMentions: { parse: [] } };
}
const shown = new Map();
export async function liveTick(g) {
  const c = chan(g, auto(g).live), s = db.kvGet('live:' + g.id, null); if (!c) { if (s) await dropLive(g); return false; }
  const m = s?.channel === c.id ? await c.messages.fetch(s.message).catch(e => { if (e?.code !== 10008) throw e; return null; }) : null;
  if (!m) { if (s) await dropLive(g); shown.delete(g.id); await signWithLive(g, c, 'music', '`/np` shows what you\'re playing on Brew, with the cover\n`/play` puts a song on in voice'); return true; }
  const v = liveView(g), key = m.id + JSON.stringify(v.components); if (shown.get(g.id) === key) return false; shown.set(g.id, key);
  const edit = x => m.edit({ components: x.components, allowedMentions: x.allowedMentions }); await edit(v).catch(() => edit(liveView(g, false))); return true; // a picture Discord can't load doesn't take the list with it
}
live.view = liveView;

/* ---- for the owner ---- */
const dm = async (g, e) => { const u = await B.client.users.fetch(g.ownerId).catch(() => null); return !!u && u.send({ embeds: [e] }).then(() => true, () => false); };
const dayBack = (now, n) => new Date(now - n * D).toISOString().slice(0, 10);
const openTickets = g => db.all('SELECT * FROM tickets WHERE guild = ? AND closed = 0 ORDER BY opened', g.id).filter(t => g.channels.cache.has(t.channel)), reportsOf = (g, q, ...a) => db.all(`SELECT * FROM reports WHERE ${q} ORDER BY id`, ...a).filter(r => r.channel ? g.channels.cache.has(r.channel) || B.client.channels.cache.get(r.channel)?.guildId === g.id : r.guild === g.id);
const repLine = r => `${r.kind === 'bug' ? '🐞' : '✨'} ${r.message ? `[${esc(cut(r.title, 70)).replace(/[[\]]/g, '')}](https://discord.com/channels/${B.client.channels.cache.get(r.channel)?.guildId || r.guild}/${r.channel}/${r.message})` : esc(cut(r.title, 70))}`;
export function summaryOf(g, now) {
  const sum = (a, b) => db.get('SELECT COALESCE(SUM(msgs),0) AS msgs, COALESCE(SUM(joins),0) AS joins, COALESCE(SUM(leaves),0) AS leaves FROM stats WHERE guild = ? AND day >= ? AND day < ?', g.id, dayBack(now, a), dayBack(now, b)), w = sum(7, 0), p = sum(14, 7), since = now - 7 * D;
  const names = l => l.length ? ': ' + l.slice(0, 12).map(x => esc(cut(x, 30))).join(', ') + (l.length > 12 ? ` and ${l.length - 12} more` : '') : '', more = (a, b) => b ? ` (${a >= b ? '+' : ''}${num(a - b)} than the week before)` : '';
  const came = [...g.members.cache.values()].filter(m => !m.user.bot && m.joinedTimestamp > since).map(m => m.displayName), left = db.kvGet('left:' + g.id, []).filter(x => x.at > since).map(x => x.n);
  const busy = db.all('SELECT channel, SUM(n) AS n FROM chanstats WHERE guild = ? AND day >= ? AND day < ? GROUP BY channel ORDER BY n DESC', g.id, dayBack(now, 7), dayBack(now, 0)).filter(x => g.channels.cache.has(x.channel)).slice(0, 3), t = openTickets(g), r = reportsOf(g, 'at > ?', since), wk = weekOf(g);
  return embed('', { title: `your week on ${cut(g.name, 80)}`, color: COLOR.pink, fields: [
    { name: 'people', value: cut(`👋 **${w.joins}** joined${names(came)}\n🚪 **${w.leaves}** left${names(left)}\n🧸 **${num(g.memberCount)}** members now`, 1000) },
    { name: 'chat', value: `💬 **${num(w.msgs)}** messages${more(w.msgs, p.msgs)}\n${busy.length ? '🔝 ' + busy.map(x => `<#${x.channel}> ${num(x.n)}`).join(' · ') : '🔝 bear only just started counting per channel'}` },
    { name: `open tickets · ${t.length}`, value: t.length ? cut(t.slice(0, 8).map(x => `<#${x.channel}> from <@${x.owner}> ${ts(x.opened)}`).join('\n'), 1000) : 'none, all answered' },
    { name: `new Brew reports · ${r.length}`, value: r.length ? cut(r.slice(-6).map(repLine).join('\n'), 1000) : 'none this week' },
    ...(wk?.winner && !wk.open && now - wk.ends < 7 * D ? [{ name: 'song of the week', value: `🏆 ${esc(wk.winner.name)} from <@${wk.winner.user}>` }] : [])] });
}
export async function summary(g, now) {
  if (!auto(g).summary) return false; const w = wall(now), k = 'summary:' + g.id, monday = wall(now - (w.dow - 1) * D).day; if (w.hour < 10 || w.hour > 21 || db.kvGet(k) === monday) return false;
  db.kvSet(k, monday); return dm(g, summaryOf(g, now));
}
export async function helper(g, now) {
  if (!auto(g).helper) return 0; const w = wall(now); if (w.hour < 9 || w.hour > 21) return 0; const k = 'helper:' + g.id, told = db.kvGet(k, {}), lines = [], keep = {};
  for (const t of openTickets(g)) try {
    const last = [...(await g.channels.cache.get(t.channel).messages.fetch({ limit: 50 })).values()].filter(m => !m.author?.bot).sort((a, b) => b.createdTimestamp - a.createdTimestamp)[0];
    if (last && last.author.id !== t.owner) continue; const at = last?.createdTimestamp || t.opened, id = `t${t.channel}:${last?.id || 0}`; if (told[id]) keep[id] = 1; else if (now - at > D) { keep[id] = 1; lines.push(`🎫 <#${t.channel}> from <@${t.owner}>, waiting since ${ts(at)}`); }
  } catch (e) { log.warn('[helper]', e.message); }
  for (const r of reportsOf(g, "status = 'new'")) { const id = 'r' + r.id; if (told[id]) keep[id] = 1; else if (now - r.at > D) { keep[id] = 1; lines.push(`${repLine(r)} from <@${r.user}>, waiting since ${ts(r.at)}`); } }
  if (!lines.length) { if (Object.keys(told).length !== Object.keys(keep).length) db.kvSet(k, keep); return 0; }
  if (await dm(g, embed(cut(lines.slice(0, 15).join('\n') + (lines.length > 15 ? `\nand ${lines.length - 15} more` : ''), 4000), { title: 'still waiting for an answer', footer: 'bear tells you once for each' }))) db.kvSet(k, keep); return lines.length;
}

const running = new Set();
export async function tick(now = Date.now()) {
  for (const g of B.client.guilds.cache.values()) {
    if (running.has(g.id)) continue; running.add(g.id);
    try { for (const [n, f] of Object.entries({ weekEnd, weekStart, weekCatchUp, question, live: liveTick, summary, helper })) await f(g, now).catch(e => log.warn(`[auto] ${n}:`, e.message)); } finally { running.delete(g.id); }
  }
}
const WHAT = { question: ['💭 question of the day', 'between 15:00 and 21:00, when nobody wrote for three hours'], songs: ['🏆 song of the week', 'Monday to Sunday 19:00, the most 🔥 wins'], live: ['🎧 listening right now', 'a list that stays under the sign'], summary: ['📬 weekly summary', 'Mondays after 10:00, a DM to the owner'], helper: ['⏰ quiet helper', 'a DM to the owner after a day without an answer'] };
export function register() {
  const place = (n, d) => s => s.setName(n).setDescription(d).addChannelOption(o => o.setName('channel').setDescription('Where? Leave it empty to turn it off').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)), flip = (n, d) => s => s.setName(n).setDescription(d).addBooleanOption(o => o.setName('on').setDescription('On or off').setRequired(true));
  B.slash(new S().setName('auto').setDescription('Things bear does by itself').setDefaultMemberPermissions(P.ManageGuild).addSubcommand(s => s.setName('list').setDescription('What is on, and where'))
    .addSubcommand(place('question', 'One small question a day, only when the chat is quiet')).addSubcommand(place('songs', 'Song of the week: people post songs, the most 🔥 wins')).addSubcommand(place('live', 'A list of who is listening on Brew right now'))
    .addSubcommand(flip('summary', 'A summary of the week for the server owner, on Mondays')).addSubcommand(flip('helper', 'Tell the owner when a ticket or report waits longer than a day')), async i => {
    const sub = i.options.getSubcommand(), show = () => Object.entries(WHAT).map(([k, [n, d]]) => { const v = auto(i.guild)[k]; return `${n}: ${typeof v === 'string' ? `<#${v}>` : v ? '**on**' : 'off'}\n-# ${d}`; }).join('\n');
    if (sub === 'list') return say(i, embed(show(), { title: 'what bear does by itself' }), { ephemeral: true });
    if ((sub === 'summary' || sub === 'helper') && i.user.id !== i.guild.ownerId && !i.member.permissions.has(P.Administrator)) return fail(i, 'Only an admin can change what the owner gets.');
    const v = sub === 'summary' || sub === 'helper' ? !!i.options.getBoolean('on') : i.options.getChannel('channel')?.id || null; if (typeof v === 'string') { const c = i.guild.channels.cache.get(v), may = c?.permissionsFor(i.guild.members.me); if (!may?.has(P.ViewChannel) || !may.has(P.SendMessages)) return fail(i, `I can't write in <#${v}>.`); }
    update(i.guild, s => { s.auto[sub] = v; }); await ok(i, `${WHAT[sub][0]}: ${typeof v === 'string' ? `<#${v}>` : v ? 'on' : 'off'}\n-# ${WHAT[sub][1]}`, { ephemeral: true });
  });
  B.on('messageCreate', async m => {
    if (!m.guild || m.author.bot || m.system || m.webhookId) return; const c = m.channel?.isThread?.() ? m.channel.parentId : m.channelId;
    if (c) db.run('INSERT INTO chanstats (guild, channel, day, n) VALUES (?, ?, ?, 1) ON CONFLICT (guild, channel, day) DO UPDATE SET n = n + 1', m.guild.id, c, DAY());
    if (auto(m.guild).songs === m.channelId && isSong(m)) await entry(m.guild, m.channelId, m.id, m.author.id, false, m);
  });
  B.on('guildMemberRemove', m => { if (m.user?.bot) return; db.kvSet('left:' + m.guild.id, [...db.kvGet('left:' + m.guild.id, []).filter(x => Date.now() - x.at < 14 * D), { n: m.displayName || m.user.username, at: Date.now() }].slice(-200)); });
  B.every(60e3, () => tick(), 'auto'); B.every(D, () => { db.run('DELETE FROM chanstats WHERE day < ?', dayBack(Date.now(), 60)); }, 'channel numbers');
}
