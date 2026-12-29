// Brew ☕: what people are listening to (Discord status or a linked Brew account), the Brew library on this PC,
// new Brew for Windows builds announced automatically, download links. Bug reports and requests are in reports.js.
import { SlashCommandBuilder as S, PermissionFlagsBits as P, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, AttachmentBuilder } from 'discord.js';
import crypto from 'node:crypto';
import { B } from '../bear.js';
import { db, settings, update } from '../db.js';
import { config, isOwner } from '../config.js';
import { embed, ok, fail, say, clock, cut, esc, num, ts, COLOR, sleep } from '../util.js';
import { log } from '../log.js';
import { glow, load } from '../glow.js';
import { coverFor } from '../covers.js';
import { bar, barColour, face } from '../icons.js';
import { entry } from './regulars.js';
import { scanLibrary, searchLibrary, libCount, libState } from '../library.js';
import { brewKey, newCode, connectUrl, waitForConnect } from '../brew-link.js';

const BREW_APP_ID = process.env.BREW_DISCORD_APP_ID || '1582530218105774205'; // Brew's Discord app (rich presence)
const brewApi = async (p, o = {}) => {
  const r = await fetch(config.brewUrl + p, { ...o, headers: { 'x-brew': '1', 'user-agent': 'bear-bot', ...(o.headers || {}) }, signal: AbortSignal.timeout(10e3) });
  if (!r.ok) throw new Error(`Brew answered ${r.status}`);
  return r.json();
};

// 1) Discord status (desktop Brew with the BrewPresence plugin, Brew for Windows, the iPhone app) 2) a linked Brew account
export function brewActivity(member) {
  const a = member?.presence?.activities?.find(x => x.applicationId === BREW_APP_ID || /^brew\b/i.test(x.name || ''));
  if (!a) return null;
  const big = a.assets?.largeImageURL?.({ size: 1024 }) || null;
  const start = a.timestamps?.start ? +a.timestamps.start : null, end = a.timestamps?.end ? +a.timestamps.end : null;
  return { title: a.details || a.name, artist: (a.state || '').replace(/^by\s+/i, ''), album: a.assets?.largeText || '', cover: big, pos: start ? (Date.now() - start) / 1000 : null, dur: start && end ? (end - start) / 1000 : null, via: 'Discord status' };
}
// the same, looked up in every server bear shares with this person (for /np in a server bear isn't in)
function activityAnywhere(userId) {
  for (const g of B.client.guilds.cache.values()) { const p = g.presences?.cache.get(userId), a = p && brewActivity({ presence: p }); if (a) return a; }
  return null;
}
async function linkedNow(userId, song) {
  const l = db.get('SELECT * FROM brew_links WHERE user = ?', userId); if (!l) return null;
  try {
    const j = await brewApi('/api/presence?plays=1' + (song?.title ? `&ti=${encodeURIComponent(cut(song.title, 200))}&ar=${encodeURIComponent(cut(song.artist || '', 200))}` : ''), { headers: { authorization: 'Bearer ' + l.token } });
    const plays = j.plays && Number.isFinite(j.plays.all) ? { song: j.plays.song, all: j.plays.all } : undefined; // (1.13) how often, for the small line under /np
    if (!j.now) return { idle: true, name: j.name, plays };
    const n = j.now, pos = n.pos == null ? null : n.paused ? n.pos : n.pos + (Date.now() - n.at) / 1000; // free accounts: Brew knows the song, not the second
    return { title: n.title, artist: n.artist, album: n.album, cover: n.cover, chosen: !!n.chosen, pos: pos == null ? null : Math.min(pos, n.duration || pos), dur: n.duration, paused: n.paused, plays, via: `Brew · @${j.name}` };
  } catch (e) { if (/401|403/.test(e.message)) db.run('DELETE FROM brew_links WHERE user = ?', userId); return null; }
}
/* the /np message: a box with the cover, and a stripe and bar in its colours, and two buttons to vote. Real reactions need bear to be in the server; buttons
   under its own message work everywhere, also where people only brought bear along on their own account. */
export function voteRow(message) {
  const n = { f: 0, t: 0 }; if (message) for (const r of db.all('SELECT v, COUNT(*) AS n FROM npvotes WHERE message = ? GROUP BY v', message)) n[r.v] = r.n;
  const b = (k, e) => { const x = new ButtonBuilder().setCustomId('npv:' + k).setEmoji({ name: e }).setStyle(ButtonStyle.Secondary); return n[k] ? x.setLabel(String(n[k])) : x; };
  return new ActionRowBuilder().addComponents(b('f', '🔥'), b('t', '🗑️'));
}
export const draw = { glow, load, coverFor, again: 2500 }; // the tests can break these
// what somebody plays. The Discord status knows the song at once; a linked account also knows the cover they chose for it themselves, and that one wins.
const sameSong = (a, b) => { const k = x => String(x || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''); return !!k(a.title) && k(a.title) === k(b.title); };
export async function withOwnCover(userId, quick) {
  if (!quick) return linkedNow(userId);
  let plays; const n = await coverOf(userId, quick, l => { if (l?.plays) plays = l.plays; return l; }); return plays ? { ...n, plays } : n;
}
async function coverOf(userId, quick, mark) {
  let l = await Promise.race([linkedNow(userId, quick).then(mark), sleep(4000).then(() => null)]).catch(() => null);
  // (1.12) just started: Brew is still sending the cover of the file. Asked once more
  if (l && !l.idle && !l.cover && !quick.cover && sameSong(l, quick)) { await sleep(draw.again); l = await Promise.race([linkedNow(userId, quick).then(mark), sleep(3000).then(() => null)]).catch(() => null) || l; }
  if (!l || l.idle || !sameSong(l, quick)) { if (!quick.cover) log.info(`[np] no cover with the song: ${!l ? 'the account isn\'t linked or didn\'t answer' : l.idle ? 'Brew says nothing is playing' : 'Brew says another song is playing'}`); return quick; }
  if (!l.cover) { if (!quick.cover) log.info('[np] no cover with the song: Brew has none for it (no picture in the file, hidden from Discord, or an app that doesn\'t send it yet)'); return quick; }
  return l.chosen || !quick.cover ? { ...quick, cover: l.cover, spare: quick.cover } : { ...quick, spare: l.cover };
}
// the picture of a song: the one that came with it, if it answers. Otherwise the same song is looked up. Songs from somebody's own files have a
// picture that is only there for 15 minutes, so that one is sent along with the message instead of linked.
async function pictureOf(n) {
  for (const c of [n.cover, n.spare]) { // (1.12) the second one when the first doesn't answer any more
    if (!c) continue;
    const soon = /^https:\/\/(?:cukees\.com|media\.discordapp\.net\/external\/.*cukees\.com)\/cv\//.test(c), here = await draw.load(c).catch(() => null);
    if (here) return soon ? { src: here, url: 'attachment://cover.jpg', files: [new AttachmentBuilder(here, { name: 'cover.jpg' })] } : { src: c, url: c };
    log.info(`[np] a cover didn't load (${soon ? 'the one from Brew' : 'the one from the status'})`);
  }
  const u = await draw.coverFor(n.title, n.artist).catch(() => null); if (!u) log.info('[np] no cover found by title and artist either'); return u ? { src: u, url: u } : null;
}
/** the small line at the bottom, like on last.fm. Every hundredth play of a song gets a little party */
export const playsLine = p => { if (!p || !(p.all > 0)) return ''; const s = p.song, w = n => n === 1 ? 'play' : 'plays'; return `-# ${s == null ? '' : s > 0 ? `${s % 100 === 0 ? '🎉 ' : ''}**${num(s)}** ${w(s)} of this song · ` : 'first time playing this · '}**${num(p.all)}** ${w(p.all)} on Brew in total`; };
async function nowMessage(user, n) {
  const name = user.globalName || user.username, d = n.dur || 0, album = n.album && n.album !== n.title ? n.album : '', V2 = MessageFlags.IsComponentsV2, t = content => ({ type: 10, content });
  const p = await pictureOf(n), [g, me] = await Promise.all([p ? draw.glow(p.src).catch(e => { log.warn('[np] picture:', e.message); return null; }) : null, face(user.displayAvatarURL({ extension: 'png', forceStatic: true, size: 128 }), 4000)]);
  const hue = g ? await barColour(g.hue, 4000) : null;
  const words = `### ${esc(cut(n.title, 150))}\n${esc(cut(n.artist, 120))}${album ? `${n.artist ? ' · ' : ''}*${esc(cut(album, 80))}*` : ''}`.trim(), time = d && n.pos != null ? `${bar(n.pos / d, 9, hue)}  ${clock(n.pos)} / ${clock(d)}${n.paused ? ' · paused' : ''}` : n.paused ? '-# paused' : '';
  const all = t(`${me}${me ? '' : '-# '}${esc(name)} is listening on Brew\n${words}`), pic = p?.url;
  const parts = [pic ? { type: 9, components: [all], accessory: { type: 11, media: { url: pic }, description: cut(`The cover of ${n.title}`, 200) } } : all];
  const count = playsLine(n.plays); if (time || count) parts.push(t([time, count].filter(Boolean).join('\n'))); parts.push(voteRow().toJSON());
  return { flags: V2, ...(p?.files ? { files: p.files } : {}), components: [{ type: 17, accent_color: g?.accent ?? COLOR.pink, components: parts }], allowedMentions: { parse: [] } };
}
// links this Discord account to a Brew account: a page on cukees.com asks, and bear gets a login that only shows what's playing
async function linkFlow(i, lead = '') {
  const code = crypto.randomBytes(48).toString('base64url').replace(/[^A-Za-z0-9]/g, '').slice(0, 40).padEnd(40, 'b');
  await say(i, { embeds: [embed(`${lead}1. press the button (sign in to Brew if it asks)\n2. press **Connect** there\n3. come back: bear sees it within a few seconds\n\n-# the button works once, for you only. bear can see which song you're playing and how often you played it, nothing else.`, { title: '☕ link your Brew account', color: COLOR.brown })], components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setURL(`${config.brewUrl}/bear?code=${code}`).setLabel('open Brew'))] }, { ephemeral: true });
  for (let k = 0; k < 55; k++) { // Brew keeps the code for five minutes
    await sleep(5000);
    const r = await brewApi('/api/presence-link?code=' + code).catch(() => null);
    if (!r?.token) continue;
    db.run('INSERT INTO brew_links (user, token, name, at) VALUES (?, ?, ?, ?) ON CONFLICT (user) DO UPDATE SET token = excluded.token, name = excluded.name, at = excluded.at', i.user.id, r.token, r.name || '', Date.now());
    log.info(`[brew] ${i.user.tag} linked Brew account @${r.name}`);
    return i.followUp({ embeds: [embed(`✅ linked to Brew as **@${esc(r.name)}**. play something and type \`/np\` 🧸`, { color: COLOR.ok })], flags: 64 }).catch(() => { });
  }
  return i.followUp({ content: 'The Brew link timed out. Type `/np` again when you\'re ready.', flags: 64 }).catch(() => { });
}
/** a card in the updates channel of every server that has one. Says how many got it */
async function tellAll(card, row) {
  let n = 0; for (const g of B.client.guilds.cache.values()) {
    const s = settings(g).brew, ch = s.announceChannel && g.channels.cache.get(s.announceChannel); if (!ch?.isTextBased()) continue;
    const m = await ch.send({ content: s.pingRole ? `<@&${s.pingRole}>` : undefined, embeds: [card], ...(row ? { components: [row] } : {}), allowedMentions: { roles: s.pingRole ? [s.pingRole] : [] } }).catch(e => { log.warn(`[brew] news in ${g.name}:`, e.message); return null; });
    if (m) { n++; if (m.crosspostable) m.crosspost().catch(() => { }); }
  } return n;
}
/* (1.13) Brew for iPhone: asks the App Store itself, so the news comes when people can really get the update, not when it's sent to Apple */
export const STORE = 'https://apps.apple.com/app/id6847222938';
export const newer = (a, b) => { const x = String(a).split('.'), y = String(b).split('.'); for (let k = 0; k < Math.max(x.length, y.length); k++) { const d = (+x[k] || 0) - (+y[k] || 0); if (d) return d > 0; } return false; };
export async function checkStore(force = false) {
  const r = await fetch('https://itunes.apple.com/lookup?id=6847222938&country=ch', { signal: AbortSignal.timeout(10e3) }).catch(() => null), j = r?.ok ? await r.json().catch(() => null) : null, a = j?.results?.[0]; if (!a || !/^\d+(\.\d+)*$/.test(a.version || '')) return null;
  const prev = db.kvGet('brew:iphone', null); if (!prev && !force) { db.kvSet('brew:iphone', a.version); return a; }
  if (!force && !newer(a.version, prev)) return a; // Apple's servers sometimes still give the old version for a while: that isn't news
  db.kvSet('brew:iphone', a.version); log.ok(`[brew] new Brew for iPhone in the App Store: ${a.version}`);
  const words = String(a.releaseNotes || '').trim(), card = embed(`**Brew for iPhone ${a.version}** is in the App Store ☕${words ? `\n\n${esc(cut(words, 1500))}` : ''}`, { title: '☕ new Brew for iPhone', color: COLOR.brown, time: true, url: STORE });
  await tellAll(card, new ActionRowBuilder().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('App Store').setURL(STORE), new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('cukees.com').setURL(config.brewUrl))); return a;
}
let lastWin = null;
async function checkBuilds(force = false) {
  const j = await brewApi('/download/windows.json').catch(() => null); if (!j?.version) return null;
  const prev = db.kvGet('brew:windows', null);
  if (!prev) { db.kvSet('brew:windows', j.version); lastWin = j; return j; }
  lastWin = j;
  if (prev === j.version && !force) return j;
  db.kvSet('brew:windows', j.version);
  log.ok(`[brew] new Brew for Windows: ${j.version}`);
  const card = embed(`**Brew for Windows ${j.version}** is out ☕\nOpen Brew and it updates by itself, or download it below.${j.size ? `\n-# ${(j.size / 1048576).toFixed(1)} MB` : ''}`, { title: '☕ new Brew update', color: COLOR.brown, time: true, url: config.brewUrl });
  const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('download for Windows').setURL(j.url || `${config.brewUrl}/download/windows`), new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('cukees.com').setURL(config.brewUrl));
  await tellAll(card, row);
  return j;
}

export function register() {
  // works in every server, in DMs and group chats once you add bear to your own Discord account
  B.button('npv', async (i, v) => {
    if (!['f', 't'].includes(v)) return; const m = i.message.id, was = db.get('SELECT v FROM npvotes WHERE message = ? AND user = ?', m, i.user.id)?.v;
    if (was === v) db.run('DELETE FROM npvotes WHERE message = ? AND user = ?', m, i.user.id); // the same again takes it back
    else db.run('INSERT INTO npvotes (message, user, v, at) VALUES (?, ?, ?, ?) ON CONFLICT (message, user) DO UPDATE SET v = excluded.v', m, i.user.id, v, Date.now());
    await i.update({ components: [voteRow(m)] });
  });
  B.every(24 * 3600e3, () => { db.run('DELETE FROM npvotes WHERE at < ?', Date.now() - 90 * 864e5); db.run('DELETE FROM npsongs WHERE at < ?', Date.now() - 90 * 864e5); }, 'np votes');
  B.slash(new S().setName('np').setDescription('Show what you\'re listening to on Brew').addBooleanOption(o => o.setName('private').setDescription('Only you see it')), async i => {
    const hush = !!i.options.getBoolean('private'), linked = db.get('SELECT 1 AS y FROM brew_links WHERE user = ?', i.user.id);
    const quick = activityAnywhere(i.user.id);
    if (!quick && !linked) return linkFlow(i, 'So `/np` works anywhere, link your Brew account once:\n');
    await i.deferReply(hush ? { flags: 64 } : {});
    const n = await withOwnCover(i.user.id, quick);
    if (!n || n.idle) return say(i, n ? 'You aren\'t playing anything on Brew right now.' : 'Brew signed bear out. Type `/np` again to link your account.', { color: COLOR.info });
    const m = await say(i, await nowMessage(i.user, n)); if (!hush && m?.id && i.guild) {
      db.run('INSERT OR REPLACE INTO npsongs (message, guild, user, title, artist, at) VALUES (?, ?, ?, ?, ?, ?)', m.id, i.guild.id, i.user.id, cut(n.title, 200), cut(n.artist, 200), Date.now()); // for /charts
      await entry(i.guild, i.channelId, m.id, i.user.id, true); // it can win the song of the week
    }
    if (!linked && !db.kvGet('nphint:' + i.user.id)) { db.kvSet('nphint:' + i.user.id, 1); i.followUp({ embeds: [embed('want to see how often you played it, too? link your Brew account once with `/brew link`', { color: COLOR.info })], flags: 64 }).catch(() => { }); } // said once per person
  }, { anywhere: true });
  // (1.13) what this server plays: only songs people posted themselves with /np
  B.slash(new S().setName('charts').setDescription('The songs this server posts and likes the most').addStringOption(o => o.setName('time').setDescription('From when (default: this month)').addChoices({ name: 'last 7 days', value: '7' }, { name: 'last 30 days', value: '30' }, { name: 'last 90 days', value: '90' })), async i => {
    const days = +(i.options.getString('time') || 30), rows = db.all("SELECT s.*, (SELECT COUNT(*) FROM npvotes v WHERE v.message = s.message AND v.v = 'f' AND v.user != s.user) AS fire FROM npsongs s WHERE s.guild = ? AND s.at > ? ORDER BY s.at", i.guild.id, Date.now() - days * 864e5), m = new Map(), k = x => String(x || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
    for (const r of rows) { const id = k(r.title) + '|' + k(r.artist), o = m.get(id) || { title: r.title, artist: r.artist, fire: 0, n: 0, who: new Set() }; o.fire += r.fire; o.n++; o.who.add(r.user); m.set(id, o); }
    if (!m.size) return say(i, 'Nobody posted a song yet. Play something on Brew and type `/np`.', { color: COLOR.info });
    const l = [...m.values()].sort((a, b) => b.fire - a.fire || b.who.size - a.who.size || b.n - a.n).slice(0, 10), top = db.all('SELECT user, COUNT(*) AS n FROM npsongs WHERE guild = ? AND at > ? GROUP BY user ORDER BY n DESC LIMIT 1', i.guild.id, Date.now() - days * 864e5)[0];
    return say(i, embed(l.map((x, n) => `${['🥇', '🥈', '🥉'][n] || `**${n + 1}.**`} **${esc(cut(x.title, 70))}**${x.artist ? ` · ${esc(cut(x.artist, 50))}` : ''}${x.fire ? ` · ${x.fire} 🔥` : ''}${x.who.size > 1 ? ` · ${x.who.size} people` : ''}`).join('\n') + `\n\n-# ${num(rows.length)} ${rows.length === 1 ? 'song' : 'songs'} posted with /np, most by <@${top.user}>`, { title: `the charts · last ${days} days`, color: COLOR.pink }));
  });
  B.slash(new S().setName('brew').setDescription('Brew ☕ cukees\' music player')
    .addSubcommand(s => s.setName('nowplaying').setDescription('What someone is listening to on Brew').addUserOption(o => o.setName('user').setDescription('Who (default: you)')))
    .addSubcommand(s => s.setName('listening').setDescription('Everyone in this server listening on Brew right now'))
    .addSubcommand(s => s.setName('link').setDescription('Link your Brew account so bear can see what you play'))
    .addSubcommand(s => s.setName('unlink').setDescription('Unlink your Brew account'))
    .addSubcommand(s => s.setName('download').setDescription('Get Brew'))
    .addSubcommand(s => s.setName('search').setDescription('Search the Brew library on bear\'s PC').addStringOption(o => o.setName('query').setDescription('Song, artist or album').setRequired(true)))
    .addSubcommand(s => s.setName('library').setDescription('About the Brew library bear can play'))
    .addSubcommand(s => s.setName('setup').setDescription('Brew channels for this server (staff)')
      .addChannelOption(o => o.setName('updates').setDescription('New Brew versions (Windows and iPhone) are posted here').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
      .addChannelOption(o => o.setName('reports').setDescription('/report bug reports go here').addChannelTypes(ChannelType.GuildText, ChannelType.GuildForum))
      .addChannelOption(o => o.setName('requests').setDescription('/request feature requests go here').addChannelTypes(ChannelType.GuildText, ChannelType.GuildForum))
      .addRoleOption(o => o.setName('ping').setDescription('Role pinged for new builds')))
    .addSubcommand(s => s.setName('announce').setDescription('Post a Brew announcement everywhere it\'s set up (owner)').addStringOption(o => o.setName('text').setDescription('Text (\\n = new line)').setRequired(true).setMaxLength(3500)).addStringOption(o => o.setName('title').setDescription('Title').setMaxLength(200)))
    .addSubcommand(s => s.setName('connect').setDescription('Connect bear to Brew, so /report and /request land in Brew\'s support inbox (owner)'))
    .addSubcommand(s => s.setName('rescan').setDescription('Look for new songs in the Brew music folders (owner)')), async i => {
    const sub = i.options.getSubcommand();
    if (sub === 'nowplaying') {
      const u = i.options.getUser('user') || i.user, m = i.guild ? await i.guild.members.fetch({ user: u.id, withPresences: true }).catch(() => null) : null;
      await i.deferReply();
      const n = await withOwnCover(u.id, brewActivity(m));
      if (!n) return say(i, `${u.id === i.user.id ? 'You aren\'t' : `**${u.username}** isn't`} playing anything on Brew right now${db.get('SELECT 1 FROM brew_links WHERE user = ?', u.id) ? '' : `.\n-# turn on Discord status in Brew, or \`/brew link\` your account`}.`, { color: COLOR.info });
      if (n.idle) return say(i, `**${u.username}** isn't playing anything on Brew right now.`, { color: COLOR.info });
      return say(i, await nowMessage(u, u.id === i.user.id ? n : { ...n, plays: null })); // your numbers are yours to show
    }
    if (sub === 'listening') {
      await i.deferReply();
      const ms = await i.guild.members.fetch({ withPresences: true }).catch(() => i.guild.members.cache);
      const on = [...ms.values()].map(m => [m, brewActivity(m)]).filter(([, a]) => a);
      return say(i, embed(on.map(([m, a]) => `☕ ${m} · **${esc(cut(a.title, 60))}**${a.artist ? ` · ${esc(cut(a.artist, 40))}` : ''}`).join('\n') || 'Nobody here is listening on Brew right now.', { title: `listening on Brew · ${on.length}`, color: COLOR.brown }));
    }
    if (sub === 'link') return linkFlow(i);
    if (sub === 'unlink') { const r = db.run('DELETE FROM brew_links WHERE user = ?', i.user.id); return r.changes ? ok(i, 'Unlinked. (You can also sign that session out in Brew → Settings → Sessions.)', { ephemeral: true }) : fail(i, 'You weren\'t linked.'); }
    if (sub === 'download') {
      const j = lastWin || await checkBuilds().catch(() => null);
      return say(i, { embeds: [embed(`a cozy music player for your own music: synced lyrics, playlists, listening together, Discord status.\n\n**Windows:** ${j?.version ? `version ${j.version}` : 'from cukees.com'}\n**iPhone:** in the App Store\n**Web:** sign in on cukees.com\n**Help & ideas:** ${config.supportInvite}`, { title: '☕ get Brew', color: COLOR.brown })],
        components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Windows').setURL(`${config.brewUrl}/download/windows`), new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('iPhone').setURL(STORE), new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('cukees.com').setURL(config.brewUrl), new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Discord').setURL(config.supportInvite))] });
    }
    if (sub === 'search') {
      const rows = searchLibrary(i.options.getString('query'), 15);
      return say(i, embed(rows.map(r => `🎵 **${esc(cut(r.title, 60))}**${r.artist ? ` · ${esc(cut(r.artist, 30))}` : ''}${r.album ? ` — *${esc(cut(r.album, 40))}*` : ''} \`${clock(r.duration)}\``).join('\n') || 'Nothing found.', { title: `Brew library · ${num(libCount())} songs`, footer: 'play one with /play song:', color: COLOR.brown }));
    }
    if (sub === 'library') {
      const top = db.all('SELECT artist, COUNT(*) AS n FROM brew_tracks WHERE artist != \'\' GROUP BY artist ORDER BY n DESC LIMIT 8');
      const hours = db.get('SELECT SUM(duration) AS d, SUM(size) AS s FROM brew_tracks');
      return say(i, embed(config.brewDirs.length ? `**${num(libCount())}** songs · ${((hours.d || 0) / 3600).toFixed(1)} hours · ${((hours.s || 0) / 1073741824).toFixed(1)} GB\n${libState.at ? `last scan ${ts(libState.at)}` : 'scanning…'}\n\n**top artists**\n${top.map(t => `${esc(t.artist)} · ${t.n}`).join('\n') || '—'}\n\nplay anything with \`/play song:\` (whole albums and artists too)` : 'No music folders are set up. The owner adds them to `BREW_MUSIC_DIRS` in bear\'s .env file.', { title: '☕ Brew library', color: COLOR.brown }));
    }
    if (sub === 'setup') {
      if (!i.member.permissions.has(P.ManageGuild) && !isOwner(i.user.id)) return fail(i, 'You need Manage Server.');
      update(i.guild, s => { const u = i.options.getChannel('updates'), r = i.options.getChannel('reports'), q = i.options.getChannel('requests'), p = i.options.getRole('ping'); if (u) s.brew.announceChannel = u.id; if (r) s.brew.reportsChannel = r.id; if (q) s.brew.requestsChannel = q.id; if (p) s.brew.pingRole = p.id; });
      const b = settings(i.guild).brew;
      return ok(i, `**updates:** ${b.announceChannel ? `<#${b.announceChannel}>` : '—'}\n**bug reports:** ${b.reportsChannel ? `<#${b.reportsChannel}>` : '—'}\n**feature requests:** ${b.requestsChannel ? `<#${b.requestsChannel}>` : b.reportsChannel ? 'same as reports' : '—'}\n**ping:** ${b.pingRole ? `<@&${b.pingRole}>` : '—'}`);
    }
    if (!isOwner(i.user.id)) return fail(i, 'Only bear\'s owner can do that.');
    if (sub === 'connect') {
      const code = newCode();
      await say(i, { embeds: [embed(`1. press the button (sign in to Brew as yourself if it asks)\n2. Brew asks **Connect bear?** → press **Connect bear**\n3. come back here: bear sees it within a few seconds\n\n-# from then on /report and /request also land in Brew → Members → Support, and ticking one there tells the person on Discord. bear's login can't open anything else. Connecting again replaces the old one.${brewKey() ? '\n-# bear is connected already.' : ''}`, { title: '☕ connect bear to Brew', color: COLOR.brown })], components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setURL(connectUrl(code)).setLabel('open Brew'))] }, { ephemeral: true });
      const done = await waitForConnect(code);
      return i.followUp({ embeds: [embed(done ? '✅ bear is connected to Brew. Reports from now on go to the support inbox too 🧸' : 'Connecting timed out. Run `/brew connect` again when you\'re ready.', { color: done ? COLOR.ok : COLOR.info })], flags: 64 }).catch(() => { });
    }
    if (sub === 'rescan') { await i.deferReply({ flags: 64 }); const r = await scanLibrary(); return say(i, `☕ ${num(r.count)} songs in the library.`, { ephemeral: true }); }
    if (sub === 'announce') {
      await i.deferReply({ flags: 64 });
      const n = await tellAll(embed(i.options.getString('text').replace(/\\n/g, '\n'), { title: i.options.getString('title') || '☕ Brew', color: COLOR.brown, time: true }));
      return say(i, `Posted in ${n} server${n === 1 ? '' : 's'}.`, { ephemeral: true });
    }
  });

  B.every(10 * 60e3, () => checkBuilds(), 'brew builds'); B.every(20 * 60e3, () => checkStore(), 'app store');
  if (config.brewDirs.length) { setTimeout(() => scanLibrary(), 8000); B.every(6 * 3600e3, () => scanLibrary(), 'brew library'); }

  B.cmd('brew', 'brew — Brew status: latest Windows build, library size, linked accounts', async () => {
    const j = await checkBuilds().catch(() => null);
    return `Brew for Windows: ${j?.version || '?'}\nlibrary: ${libCount()} songs in ${config.brewDirs.length} folder(s)${libState.scanning ? ' (scanning)' : ''}\nlinked Brew accounts: ${db.get('SELECT COUNT(*) AS n FROM brew_links').n}\nsupport inbox: ${brewKey() ? 'connected' : 'not connected (brew-connect)'}`;
  });
  B.cmd('brew-connect', 'brew-connect — connect bear to Brew\'s support inbox (opens a link to confirm in Brew)', () => {
    const code = newCode();
    waitForConnect(code).then(ok => { if (!ok) log.warn('[brew] connecting timed out: run brew-connect again'); });
    return `open this while signed in to Brew as yourself, then press "Connect bear" (works for 10 minutes):\n${connectUrl(code)}`;
  });
  B.cmd('brew-disconnect', 'brew-disconnect — forget bear\'s Brew login (reports stay in Discord only)', () => { db.kvSet('brew:key', null); return 'forgotten. (Brew → Settings → Sessions can sign it out on cukees.com too.)'; });
  B.cmd('rescan', 'rescan — rescan the Brew music folders', async () => { const r = await scanLibrary(); return `${r.count} songs`; });
  B.cmd('announce-iphone', 'announce-iphone — post the Brew for iPhone version that is in the App Store now (even if it was posted before)', async () => { const a = await checkStore(true); return a ? `announced ${a.version}` : 'the App Store didn\'t answer'; });
  B.cmd('announce-build', 'announce-build — post the current Brew for Windows build everywhere (even if it was posted before)', async () => { const j = await checkBuilds(true); return j ? `announced ${j.version}` : 'Brew didn\'t answer'; });
}
export { checkBuilds };
