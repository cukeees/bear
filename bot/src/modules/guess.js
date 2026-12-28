// /guess: bear plays twenty seconds of a song in voice, the chat guesses. The pieces are the public previews of Deezer (or Apple).
import { SlashCommandBuilder as S, PermissionFlagsBits as P, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { joinVoiceChannel, createAudioPlayer, createAudioResource, StreamType, AudioPlayerStatus, VoiceConnectionStatus, NoSubscriberBehavior, entersState } from '@discordjs/voice';
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
import { B } from '../bear.js';
import { config } from '../config.js';
import { settings } from '../db.js';
import { fail, say, cut, esc, sleep, COLOR } from '../util.js';
import { log } from '../log.js';
import { FFMPEG } from '../media.js';
import { add } from './economy.js';
import { players, games } from './music.js';
import * as own from './guess-songs.js';

const LONG = 20, TITLE = 60, ARTIST = 25;
const MIX = { charts: 'top global', 'hip hop': 'hip hop hits', hyperpop: 'hyperpop', pop: 'pop hits', rock: 'rock classics', '2000s': 'hits 2000s', '2010s': 'hits 2010s', 'k-pop': 'k-pop hits', anime: 'anime openings', games: 'video game music' };
export const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/['’`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const bare = t => String(t || '').replace(/\s*[([][^)\]]*[)\]]/g, '').replace(/\s+[-–]\s+(?:.*\b(?:remaster(?:ed)?|version|edit|mix|live|mono|stereo|from|feat)\b.*)$/i, '').replace(/\s+(?:feat|ft)\.? .*$/i, '').trim();
function lev(a, b) { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]; }
/** is that the title (or artist)? small typing mistakes are fine, and other words around it too */
export function hit(said, want) { const a = norm(said).slice(0, 200), b = norm(want); if (!a || !b) return false; return a === b || (b.length >= 4 && ` ${a} `.includes(` ${b} `)) || (b.length >= 6 && Math.abs(a.length - b.length) <= 3 && lev(a, b) <= Math.floor(b.length / 6)); }
const mask = t => t.split(/\s+/).map(w => [...w].map((c, i) => (i === 0 || !/[\p{L}\p{N}]/u.test(c) ? c : '_')).join('\u200a')).join('   ');

/* ---- where the songs come from ---- */
const ask = async u => { const r = await fetch(u, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error('no answer'); const j = await r.json(); if (j?.error) throw new Error('no answer'); return j; };
const dz = l => (l || []).filter(t => t.preview && t.title).map(t => ({ title: bare(t.title_short || t.title), artist: t.artist?.name || '', url: t.preview, cover: t.album?.cover_big || null, link: t.link || null }));
const ap = l => (l || []).filter(t => t.previewUrl && t.trackName).map(t => ({ title: bare(t.trackName), artist: t.artistName || '', url: t.previewUrl, cover: t.artworkUrl100?.replace(/\/\d+x\d+bb\./, '/500x500bb.') || null, link: t.trackViewUrl || null }));
const shuffle = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const OURS = 'our songs', tidy = t => ({ ...t, title: bare(t.title) || t.title });
export async function songs(what, g = null) {
  const out = [], q = encodeURIComponent, mine = [];
  if (g && what.toLowerCase() === OURS) return shuffle(own.rows(g).map(tidy)); if (own.pageOf(what)) return shuffle((await own.fromPage(what)).map(tidy));
  if (MIX[what]) {
    try { const ps = ((await ask(`https://api.deezer.com/search/playlist?limit=15&q=${q(MIX[what])}`)).data || []).filter(p => p.nb_tracks >= 30 && p.nb_tracks <= 400).slice(0, 3); for (const p of ps) out.push(...dz((await ask(`https://api.deezer.com/playlist/${+p.id}/tracks?limit=100`)).data)); } catch (e) { log.warn('[guess] song list:', e.message); }
    if (out.length < 15) try { out.push(...ap((await ask(`https://itunes.apple.com/search?entity=song&limit=100&term=${q(MIX[what])}`)).results)); } catch (e) { log.warn('[guess] song list:', e.message); }
  } else for (const name of String(what).split(',').map(x => x.trim()).filter(Boolean).slice(0, 8)) {
    if (g) mine.push(...own.rows(g, name).map(tidy));
    let got = []; try { const l = (await ask(`https://api.deezer.com/search/artist?limit=5&q=${q(name)}`)).data || [], a = l.find(x => norm(x.name) === norm(name)); if (a) got = dz((await ask(`https://api.deezer.com/artist/${+a.id}/top?limit=50`)).data); } catch (e) { log.warn('[guess] song list:', e.message); }
    if (!got.length) try { got = ap((await ask(`https://itunes.apple.com/search?entity=song&attribute=artistTerm&limit=60&term=${q(name)}`)).results).filter(t => norm(t.artist).includes(norm(name))); } catch (e) { log.warn('[guess] song list:', e.message); }
    out.push(...got);
  }
  const seen = new Set(mine.map(t => norm(t.title))), list = out.filter(t => { const k = norm(t.title); if (!k || k.length > 60 || seen.has(k)) return false; seen.add(k); return true; });
  shuffle(list); if (!mine.length) return list; shuffle(mine); const both = []; while (mine.length || list.length) { if (mine.length) both.push(mine.pop()); if (list.length) both.push(list.pop()); } return both; // the uploaded ones take turns with the released ones
}
/* ---- the sound ---- */
const OK_HOST = /^https:\/\/[a-z0-9.-]+\.(?:dzcdn\.net|deezer\.com|apple\.com|mzstatic\.com)\//;
async function load(url) {
  const tmp = () => { const f = path.join(config.dataDir, 'cache', `guess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.ogg`); fs.mkdirSync(path.dirname(f), { recursive: true }); return f; };
  if (url.startsWith('own:')) { const f = own.fileOf(url.slice(4)), t = tmp(); if (!f) throw new Error('that song is gone'); await fs.promises.copyFile(f, t); return t; } if (url.startsWith('page:')) return own.loadPage(url.slice(5), tmp());
  if (!OK_HOST.test(url)) throw new Error('unknown address'); const r = await fetch(url, { signal: AbortSignal.timeout(12e3) }); if (!r.ok) throw new Error('no preview'); const b = Buffer.from(await r.arrayBuffer()); if (b.length < 5000 || b.length > 6e6) throw new Error('no preview'); const f = path.join(config.dataDir, 'cache', `guess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.audio`); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); return f; }
// (1.11) one fixed step louder or quieter for the whole piece. The old way (loudnorm) kept turning the sound up and down while it played
export const soundArgs = (f, db = 0) => ['-hide_banner', '-loglevel', 'error', '-nostdin', '-i', f, '-map', '0:a:0', '-vn', '-t', String(LONG), '-af', `volume=${db.toFixed(1)}dB,alimiter=limit=0.9:level=false,aresample=48000:resampler=soxr,afade=t=in:d=0.4,afade=t=out:st=${LONG - 1.5}:d=1.5`, '-c:a', 'libopus', '-b:a', '192000', '-frame_duration', '20', '-ar', '48000', '-ac', '2', '-page_duration', '20000', '-f', 'ogg', 'pipe:1'];
class Voice {
  async join(vc) { this.audio = createAudioPlayer({ behaviors: { noSubscriber: NoSubscriberBehavior.Pause, maxMissedFrames: 250 } }); /* (1.10.1) as patient as the music player: the normal 5 frames gave up after a tenth of a second */ this.audio.on('error', e => log.warn('[guess]', e.message)); this.conn = joinVoiceChannel({ channelId: vc.id, guildId: vc.guild.id, adapterCreator: vc.guild.voiceAdapterCreator, selfDeaf: true }); await entersState(this.conn, VoiceConnectionStatus.Ready, 20e3).catch(() => { this.leave(); throw new Error('I couldn\'t connect to the voice channel.'); }); this.conn.subscribe(this.audio); }
  async play(f) { const db = await own.gain(f).catch(() => 0); this.hush(); const p = this.proc = spawn(FFMPEG, soundArgs(f, db), { windowsHide: true }); p.on('error', e => log.error('[guess] ffmpeg', e.message)); p.stderr.on('data', d => log.warn('[guess] ffmpeg', String(d).trim().slice(0, 300))); p.stdout.on('error', () => { }); this.audio.play(createAudioResource(p.stdout, { inputType: StreamType.OggOpus })); await entersState(this.audio, AudioPlayerStatus.Playing, 10e3); }
  hush() { this.audio?.stop(true); this.proc?.kill('SIGKILL'); this.proc = null; }
  leave() { this.hush(); try { this.conn?.destroy(); } catch { } }
}
export const io = { songs, load, voice: () => new Voice(), wait: sleep }; // the tests put pretend ones here

/* ---- the game ---- */
const box = (text, o = {}) => { const t = { type: 10, content: text }; return { flags: 32768, allowedMentions: { parse: [] }, components: [{ type: 17, accent_color: COLOR.pink, components: [o.cover ? { type: 9, components: [t], accessory: { type: 11, media: { url: o.cover } } } : t] }, ...(o.stop ? [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('gs:stop').setLabel('stop the game').setStyle(ButtonStyle.Secondary)).toJSON()] : [])] }; };
const top = s => [...s.entries()].sort((a, b) => b[1] - a[1]);
export async function play(g, ch, vc, host, list, rounds) {
  const G = { host, channel: ch.id, voice: vc.id, score: new Map(), stop: false, now: null, wake: () => { } }; games.set(g.id, G); const V = io.voice(), cookies = settings(g).economy.enabled; let done = 0, bad = 0;
  const give = (u, n) => G.score.set(u, (G.score.get(u) || 0) + n), nap = ms => Promise.race([io.wait(ms), new Promise(r => { G.wake = r; })]);
  let ahead = null; const loadFor = t => { const p = io.load(t.url); p.catch(() => { }); return p; }; // the next piece loads while the current one plays, so nobody waits
  try {
    await V.join(vc);
    for (const [k, t] of list.entries()) {
      if (G.stop || done >= rounds) break; if (bad >= 6) break; let f; try { f = await (ahead?.t === t ? ahead.p : loadFor(t)); ahead = null; } catch (e) { log.warn(`[guess] ${t.title}: ${e.message}`); bad++; continue; }
      try {
        if (G.stop) break; G.now = { ...t, title_by: null, artist_by: null }; const n = G.now; try { await V.play(f); } catch (e) { log.warn('[guess]', e.message); bad++; G.now = null; continue; } done++; if (done < rounds && list[k + 1]) ahead = { t: list[k + 1], p: loadFor(list[k + 1]) };
        const m = await ch.send(box(`### 🎧 round ${done} of ${rounds}\nwhich song is this? type the **title** (${TITLE}) or the **artist** (${ARTIST})`, { stop: true })); const over = () => G.stop || n.title_by;
        await nap(11e3); if (!over()) await m.edit(box(`### 🎧 round ${done} of ${rounds}\nwhich song is this? type the **title** (${TITLE}) or the **artist** (${ARTIST})\n\nhint: \`${mask(n.title).replace(/`/g, '\'')}\``, { stop: true })).catch(() => { }); if (!over()) await nap(LONG * 1000 - 9e3);
        G.now = null; if (G.stop) break; const who = [n.title_by && `<@${n.title_by}> got the title`, n.artist_by && `<@${n.artist_by}> got the artist`].filter(Boolean).join(', ');
        await ch.send(box(`${n.title_by ? '✅' : '⌛'} it was **${esc(cut(n.title, 100))}** · ${esc(cut(n.artist, 80))}\n${who || 'nobody got it'}`, { cover: n.cover })).catch(() => ch.send(box(`it was **${esc(cut(n.title, 100))}** · ${esc(cut(n.artist, 80))}`)).catch(() => { }));
        await nap(5e3); V.hush(); G.idle = G.score.size || done < 3 ? 0 : 1; if (!vc.members?.filter?.(x => !x.user.bot).size) break; // everybody left
      } finally { fs.rm(f, () => { }); }
    }
  } catch (e) { log.warn('[guess] stopped:', e.message); await ch.send(box(`❌ ${esc(e.message)}`)).catch(() => { }); } finally {
    ahead?.p.then(f => fs.rm(f, () => { }), () => { }); G.now = null; V.leave(); if (games.get(g.id) === G) games.delete(g.id);
  }
  const s = top(G.score); if (cookies) for (const [u, n] of s) add(g.id, u, n);
  if (done) await ch.send(box(`### 🏁 that's it\n${s.length ? s.slice(0, 5).map(([u, n], i) => `${['🥇', '🥈', '🥉'][i] || `**${i + 1}.**`} <@${u}> · ${n}${cookies ? ' 🍪' : ' points'}`).join('\n') : 'nobody got one this time'}`)).catch(() => { }); else if (!G.stop && bad) await ch.send(box('❌ the songs didn\'t load. try again in a minute, or another `music:`')).catch(() => { });
  return { done, score: G.score };
}
/** somebody typed something while a round is on */
export async function said(m) {
  const G = m.guild && games.get(m.guild.id), n = G?.now; if (!n || m.channelId !== G.channel || m.author.bot || !m.content) return false; const u = m.author.id; let got = false;
  const give = x => { G.score.set(u, (G.score.get(u) || 0) + x); got = true; };
  if (m.member?.voice && m.member.voice.channelId !== G.voice) return false; // only people who hear it
  if (!n.artist_by && n.artist.split(/\s*(?:,|&|;| feat\.? | x )\s*/i).some(a => hit(m.content, a)) ) { n.artist_by = u; give(ARTIST); }
  if (!n.title_by && hit(m.content, n.title)) { n.title_by = u; give(TITLE); G.wake(); }
  if (got) m.react('✅')?.catch?.(() => { }); return got;
}
const NAME = 'guess', DESC = 'Guess the song: bear plays a piece in voice, the chat guesses', sub = (d, run, o = {}) => B.slash(d, run, { group: NAME, groupDescription: DESC, ...o });
export function register() {
  sub(new S().setName('play').setDescription(DESC)
    .addStringOption(o => o.setName('music').setDescription('A kind of music, artists (slayr, Juice WRLD), "our songs", or a SoundCloud page').setMaxLength(200).setAutocomplete(true)).addIntegerOption(o => o.setName('rounds').setDescription('How many songs (default 5)').setMinValue(1).setMaxValue(15)), async i => {
    const vc = i.member.voice?.channel; if (!vc) return fail(i, 'Join a voice channel first.'); if (games.has(i.guild.id)) return fail(i, 'A game is running already.'); if (players.get(i.guild.id)?.current) return fail(i, 'Music is playing right now. `/stop` it first.');
    if (!vc.joinable || !vc.speakable) return fail(i, `I can't join or speak in ${vc}.`); const may = i.channel?.permissionsFor?.(i.guild.members.me); if (!may?.has(P.ViewChannel) || !may.has(P.SendMessages)) return fail(i, 'I can\'t write in this channel.');
    const what = i.options.getString('music')?.trim() || 'charts', rounds = i.options.getInteger('rounds') || 5; games.set(i.guild.id, { stop: false, channel: null }); let list = [], why = '';
    try { await i.deferReply(); list = await io.songs(MIX[what.toLowerCase()] ? what.toLowerCase() : what, i.guild.id); } catch (e) { why = e.message; log.warn('[guess]', e.message); }
    if (list.length < Math.min(rounds, 3)) { games.delete(i.guild.id); log.warn(`[guess] only ${list.length} songs for "${cut(what, 80)}"`); return say(i, what.toLowerCase() === OURS ? `❌ There are only **${list.length}** songs of your own. Add some with \`/guess add\`: single files or a zip.` : `❌ I didn't find enough songs for **${esc(cut(what, 80))}**. ${why ? cut(why, 150) : 'Check the spelling, or pick one from the list.'}`, { color: COLOR.bad }); }
    players.get(i.guild.id)?.destroy('a guessing game'); const n = Math.min(rounds, list.length), name = own.pageOf(what) ? list[0].artist || 'a playlist' : what;
    await say(i, `🎧 **guess the song** · ${esc(cut(name, 80))} · ${n} ${n === 1 ? 'round' : 'rounds'} in ${vc}\nget ready, the first one is coming`).catch(() => { });
    log.info(`[guess] ${i.guild.name}: ${n} rounds, ${cut(name, 60)}, ${list.length} songs`); play(i.guild, i.channel, vc, i.user.id, list, n).catch(e => { games.delete(i.guild.id); log.error('[guess]', e); });
  }, { auto: i => { const raw = i.options.getFocused().trim(), q = norm(raw), have = own.all(i.guild.id), mine = [...new Set(have.map(s => s.artist))]; if (/^https?:/i.test(raw)) return []; const l = [...(have.length ? [{ name: `${OURS} (${have.length})`, value: OURS }] : []), ...Object.keys(MIX)].filter(k => !q || norm(k.name || k).includes(q)); return [...(raw ? [{ name: cut(`songs by ${raw}`, 100), value: raw.slice(0, 100) }] : []), ...l, ...mine.filter(a => q && norm(a).includes(q) && norm(a) !== q).map(a => ({ name: cut(`songs by ${a}`, 100), value: a }))].slice(0, 25); } });
  const staff = i => i.member.permissions.has(P.ManageGuild) || fail(i, 'Only staff who can manage the server do that.') && false;
  let adding = new Set();
  const add = new S().setName('add').setDescription('Add your own songs to the game, also unreleased ones: files or a zip'); for (let k = 1; k <= 5; k++) add.addAttachmentOption(o => o.setName(k === 1 ? 'file' : 'file' + k).setDescription('A song (mp3, m4a, wav, flac…) or a zip with many').setRequired(k === 1));
  add.addStringOption(o => o.setName('artist').setDescription('Who it is by, for all of them (empty: from the file)').setMaxLength(60)).addStringOption(o => o.setName('title').setDescription('The title, when it is one song (empty: from the file)').setMaxLength(80)).addIntegerOption(o => o.setName('start').setDescription('Start of the piece in seconds (empty: bear finds the hook)').setMinValue(0).setMaxValue(900));
  sub(add, async i => {
    if (!staff(i)) return; if (adding.has(i.guild.id)) return fail(i, 'I\'m still adding the last ones.'); const files = ['file', 'file2', 'file3', 'file4', 'file5'].map(k => i.options.getAttachment(k)).filter(Boolean), one = files.length === 1 && !/\.zip$/i.test(files[0].name); adding.add(i.guild.id);
    try {
      await i.deferReply({ flags: 64 }); const good = [], bad = []; for (const f of files) { const r = await own.add(i.guild.id, i.user.id, f, { artist: i.options.getString('artist')?.trim() || '', title: one ? i.options.getString('title')?.trim() || '' : '', at: one ? i.options.getInteger('start') : null }); good.push(...r.good); bad.push(...r.bad); }
      log.info(`[guess] ${i.guild.name}: ${i.user.tag} added ${good.length} songs${bad.length ? `, ${bad.length} didn't work` : ''}`);
      return say(i, `${good.length ? `✅ **${good.length}** ${good.length === 1 ? 'song is' : 'songs are'} in the game now:\n${good.slice(0, 15).map(s => `**${esc(s.title)}** · ${esc(s.artist)}${s.again ? ' (replaced)' : ''}`).join('\n')}${good.length > 15 ? `\n…and ${good.length - 15} more` : ''}\n-# \`/guess play music: ${own.all(i.guild.id).length < 3 ? good[0].artist : OURS}\`` : ''}${bad.length ? `${good.length ? '\n\n' : ''}❌ didn't work:\n${bad.slice(0, 8).map(b => esc(cut(b, 150))).join('\n')}${bad.length > 8 ? `\n…and ${bad.length - 8} more` : ''}` : ''}`, { color: good.length ? COLOR.ok : COLOR.bad });
    } finally { adding.delete(i.guild.id); }
  });
  sub(new S().setName('songs').setDescription('Your own songs in the game (staff, so nobody peeks)'), i => { if (!staff(i)) return; const l = own.all(i.guild.id), by = new Map(); for (const s of l) by.set(s.artist, [...(by.get(s.artist) || []), s.title]); return say(i, l.length ? cut([...by].map(([a, t]) => `**${esc(a)}** · ${t.length}\n${esc(cut(t.join(', '), 600))}`).join('\n\n'), 3800) : 'None yet. `/guess add` takes files or a zip.', { ephemeral: true }); });
  sub(new S().setName('remove').setDescription('Take one of your own songs out of the game').addStringOption(o => o.setName('song').setDescription('Which one').setRequired(true).setAutocomplete(true)), async i => { if (!staff(i)) return; const s = await own.remove(i.guild.id, i.options.getString('song')); return s ? say(i, `🗑️ **${esc(s.title)}** is out of the game.`, { ephemeral: true }) : fail(i, 'Pick a song from the list.'); }, { auto: i => { if (!i.member?.permissions?.has?.(P.ManageGuild)) return []; const q = norm(i.options.getFocused()); return own.all(i.guild.id).filter(s => norm(s.title + ' ' + s.artist).includes(q)).slice(0, 25).map(s => ({ name: cut(`${s.title} · ${s.artist}`, 100), value: String(s.id) })); } });
  B.button('gs', async i => { const G = games.get(i.guild.id); if (!G) { await i.deferUpdate(); return; } if (i.user.id !== G.host && !i.member.permissions.has(P.ManageMessages)) return fail(i, 'Only the person who started it can stop it.'); G.stop = true; await i.deferUpdate(); G.wake?.(); });
  B.on('messageCreate', m => said(m));
}
