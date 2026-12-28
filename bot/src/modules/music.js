// Music: a YouTube, SoundCloud or Spotify link, a song name, or an uploaded mp3 / m4a / wav / flac (or your Brew library): bear
// plays it in your voice channel. ffmpeg turns it straight into Opus at the channel's full bitrate (no extra steps).
import { SlashCommandBuilder as S, ContextMenuCommandBuilder as CM, ApplicationCommandType, PermissionFlagsBits as P, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, MessageFlags } from 'discord.js';
import { joinVoiceChannel, createAudioPlayer, createAudioResource, StreamType, AudioPlayerStatus, VoiceConnectionStatus, entersState, NoSubscriberBehavior } from '@discordjs/voice';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { parseFile } from 'music-metadata';
import { B } from '../bear.js';
import { db, settings, update } from '../db.js';
import { config, isOwner } from '../config.js';
import { embed, ok, fail, say, clock, cut, esc, COLOR } from '../util.js';
import { log } from '../log.js';
import { song as webSong, songSite, songList, isList, drop, tidy, ready, FFMPEG } from '../media.js';
import { songsLike } from '../find.js';
import { icon, bar, barColour } from '../icons.js';
import { glow } from '../glow.js';
import { searchLibrary, libTrack, libAlbum, libArtist, AUDIO } from '../library.js';

const CACHE = path.join(config.dataDir, 'cache');
fs.mkdirSync(CACHE, { recursive: true });
export const players = new Map(); // guildId → Player
export const games = new Map();   // guildId → a running /guess game (it needs the voice channel for itself)

/* ---------------- getting songs ---------------- */
const NO_STREAMING = /(?:music\.apple\.com|deezer\.com|tidal\.com)/i;
export const web = { song: webSong }; // the tests put a pretend download here
async function fromWeb(q, by) { const s = await web.song(q); return { ...s, by, temp: true, source: 'web', cover: null, quality: s.quality || '', plain: s.codec === 'opus' && await ready(s.file) }; }
async function download(url, name, by) {
  const ext = (path.extname(new URL(url).pathname) || path.extname(name || '') || '.audio').toLowerCase().slice(0, 6);
  const file = path.join(CACHE, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`);
  const res = await fetch(url, { headers: { 'user-agent': 'bear-bot (cukees.com)' } });
  if (!res.ok || !res.body) throw new Error(`the download failed (${res.status})`);
  const size = +res.headers.get('content-length') || 0;
  if (size > config.maxUploadMB * 1048576) throw new Error(`that file is bigger than ${config.maxUploadMB} MB`);
  const type = res.headers.get('content-type') || '';
  if (!AUDIO.has(ext) && !/audio|video\/(mp4|webm|ogg)|octet-stream/.test(type)) throw new Error('that doesn\'t look like an audio file');
  await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(file));
  return trackFromFile(file, { by, name, temp: true });
}
async function trackFromFile(file, o = {}) {
  let meta = null; try { meta = await parseFile(file, { duration: true }); } catch { }
  const c = meta?.common || {}, f = meta?.format || {};
  let cover = null;
  const pic = c.picture?.[0];
  if (pic?.data?.length && pic.data.length < 8e6) { cover = file + '.cover' + (pic.format?.includes('png') ? '.png' : '.jpg'); await fsp.writeFile(cover, pic.data).catch(() => { cover = null; }); }
  const base = path.basename(o.name || file, path.extname(o.name || file));
  return {
    file, temp: !!o.temp, cover, plain: /opus/i.test(f.codec || '') && await ready(file), by: o.by, source: o.source || 'upload',
    title: c.title || base, artist: c.artist || c.albumartist || '', album: c.album || '', duration: f.duration || 0,
    quality: [f.codec || f.container, f.sampleRate ? `${(f.sampleRate / 1000).toFixed(1)} kHz` : '', f.bitsPerSample ? `${f.bitsPerSample}-bit` : '', f.lossless ? 'lossless' : f.bitrate ? `${Math.round(f.bitrate / 1000)} kbps` : ''].filter(Boolean).join(' · '),
  };
}
const fromLib = (row, by) => trackFromFile(row.path, { by, source: 'brew' });

/* (1.12) no gap between songs. The next song's sound is prepared while the one before still plays, and silence recorded at the start or
   end of a file isn't waited for: ffmpeg listens through each file once (a few seconds of one core at most) and says where it is. */
export function edgesOf(file) {
  return new Promise(done => {
    const p = spawn(FFMPEG, ['-hide_banner', '-nostdin', '-nostats', '-threads', '1', '-i', file, '-map', '0:a:0', '-vn', '-af', 'silencedetect=n=-60dB:d=0.25', '-f', 'null', '-'], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    let s = ''; const t = setTimeout(() => p.kill('SIGKILL'), 90e3); p.stderr.on('data', d => { s = (s + d).slice(-60000); }); p.on('error', () => { clearTimeout(t); done(null); });
    p.on('close', code => {
      clearTimeout(t); if (code !== 0) return done(null);
      const time = [...s.matchAll(/time=(\d+):(\d+):([\d.]+)/g)].pop(), total = time ? +time[1] * 3600 + +time[2] * 60 + +time[3] : 0, ev = [...s.matchAll(/silence_(start|end): (-?[\d.]+)/g)].map(m => [m[1], Math.max(0, +m[2])]);
      const first = ev[0]?.[0] === 'start' && ev[0][1] < 0.05 && ev[1]?.[0] === 'end' ? ev[1][1] : 0, last = ev.at(-1), before = ev.at(-2);
      // silence up to the very end: ffmpeg says where it began, and its end is the end of the file (older versions leave the end out)
      const from = last?.[0] === 'start' ? last[1] : last && before?.[0] === 'start' && total && last[1] >= total - 0.15 ? before[1] : null;
      done({ lead: from != null && from < first + 0.5 ? 0 : first > 0.3 ? first - 0.08 : 0, tail: from != null && from > first + 0.5 ? from + 0.12 : null });
    });
  });
}
/* ---------------- the player for one server ---------------- */
export class Player {
  constructor(guild) {
    this.guild = guild; this.queue = []; this.index = 0; this.loop = 'off'; this.volume = settings(guild).music.volume || 100;
    this.conn = null; this.proc = null; this.offset = 0; this.text = null; this.npMsg = null; this.idleTimer = null; this.aloneTimer = null; this.stopping = false;
    this.audio = createAudioPlayer({ behaviors: { noSubscriber: NoSubscriberBehavior.Pause, maxMissedFrames: 250 } });
    this.audio.on(AudioPlayerStatus.Idle, old => {
      if (this.stopping || this.seeking || !this.current) return;
      // the sound stopped although ffmpeg wasn't done: carry on from there instead of jumping to the next song
      const t = this.current, at = this.offset + (old.resource?.playbackDuration || 0) / 1000;
      if (this.proc && this.proc.exitCode !== 0 && t.duration - at > 3 && (t.tries = (t.tries || 0) + 1) <= 3) { log.warn(`[music] ${t.title}: the sound stopped at ${clock(at)}, carrying on`); return this.start(at); }
      if (t.plain && at < 1 && t.duration > 5) { log.warn(`[music] ${t.title}: couldn't go out untouched, converting it`); t.plain = false; return this.start(0); }
      this.next(true);
    });
    this.watch = setInterval(() => this.prepare(), 500); this.watch.unref?.();
    this.audio.on('error', e => { log.warn(`[music] ${this.guild.name}: ${e.message}`); });
  }
  get current() { return this.queue[this.index] || null; }
  get position() { const r = this.audio.state.resource; return this.offset + (r ? r.playbackDuration / 1000 : 0); }
  get paused() { return this.audio.state.status === AudioPlayerStatus.Paused || this.audio.state.status === AudioPlayerStatus.AutoPaused; }
  get channel() { return this.conn ? this.guild.channels.cache.get(this.conn.joinConfig.channelId) : null; }

  async connect(channel) {
    if (this.conn && this.conn.joinConfig.channelId === channel.id && this.conn.state.status !== VoiceConnectionStatus.Destroyed) return;
    this.conn?.destroy();
    this.conn = joinVoiceChannel({ channelId: channel.id, guildId: channel.guild.id, adapterCreator: channel.guild.voiceAdapterCreator, selfDeaf: true });
    this.conn.on(VoiceConnectionStatus.Disconnected, async () => {
      try { await Promise.race([entersState(this.conn, VoiceConnectionStatus.Signalling, 5000), entersState(this.conn, VoiceConnectionStatus.Connecting, 5000)]); }
      catch { this.destroy('disconnected'); }
    });
    await entersState(this.conn, VoiceConnectionStatus.Ready, 20e3).catch(() => { this.destroy(); throw new Error('I couldn\'t connect to the voice channel. Check that I can see and join it.'); });
    this.conn.subscribe(this.audio);
  }
  // (1.11) at least 192 kbps: a voice channel is on 64 when nobody changed it, and converting a song down to that is what you hear
  bitrate() { const ch = this.channel; return Math.min(Math.max(ch?.bitrate || 0, 192000), 384000); }
  // (1.11) a song from a list is only fetched shortly before its turn
  ensure(t) {
    if (!t || t.file || !t.q) return Promise.resolve(t);
    return t.loading ||= fromWeb(t.q, t.by).then(s => { const known = { title: /^song \d+$/.test(t.title) ? s.title : t.title, artist: t.artist || s.artist }; Object.assign(t, s, known); if (t.gone || this.stopping) cleanup(t); return t; }).finally(() => { t.loading = null; });
  }
  // which song comes after this one (null: none)
  get after() { return this.loop === 'track' ? this.current : this.queue[this.index + 1] || (this.loop === 'queue' && this.queue.length ? this.queue[0] : null); }
  // twice a second while something plays: the next song gets ready 8 seconds before it's needed, and a song ends where its sound ends
  prepare() {
    const t = this.current; if (!t?.file || this.stopping || this.seeking || this.audio.state.status !== AudioPlayerStatus.Playing) return;
    const n = this.after, at = this.position, end = t.edges?.tail || t.duration;
    for (const x of [n, t]) if (x?.file && x.edges === undefined && at > 1 && !this.measuring) { this.measuring = true; edgesOf(x.file).catch(() => null).then(e => { x.edges = e; this.measuring = false; }); }
    if (!end || end - at > 8) return;
    if (this.ready && !this.fits(this.ready, n)) this.drop();
    if (n?.file && !this.ready && !n.bad && (n.edges !== undefined || end - at < 4)) { const seek = n.plain ? 0 : n.edges?.lead || 0; this.ready = { t: n, seek, volume: this.volume, ...this.stream(n, seek) }; }
    const r = this.audio.state.resource; if (r) r.silencePaddingFrames = this.ready ? 0 : 5; // nothing between two songs, the usual quiet ending after the last one
    if (this.ready && t.edges?.tail && end - at < 1 && !this.cut) this.cut = setTimeout(() => { this.cut = null; if (this.current === t && this.ready && !this.stopping && !this.seeking && this.audio.state.status === AudioPlayerStatus.Playing && this.position >= end - 0.1) this.next(true); }, Math.max(0, (end - at) * 1000));
  }
  fits(r, t) { return r.t === t && r.volume === this.volume && !r.proc.exitCode && !r.proc.signalCode; }
  drop() { const r = this.ready; this.ready = null; if (r) { r.proc.stdout.removeAllListeners('data'); r.proc.kill('SIGKILL'); } }
  start(seek = 0) {
    const t = this.current; if (!t) return;
    const ready = this.ready && !seek && this.fits(this.ready, t) ? this.ready : null; if (ready) this.ready = null; else this.drop();
    clearTimeout(this.cut); this.cut = null;
    this.kill();
    clearTimeout(this.idleTimer);
    if (!t.file && t.q) {
      this.stopping = true; this.audio.stop(true); this.stopping = false;
      this.ensure(t).then(() => { if (this.current === t && !this.stopping && t.file) { this.start(seek); this.updateNp(); } }, e => { log.warn(`[music] ${t.title}: ${e.message}, skipped`); t.bad = true; if (this.current === t && !this.stopping) this.loop !== 'off' && this.queue.every(x => x.bad) ? this.destroy('nothing in the list works') : this.next(); });
      return;
    }
    this.ensure(this.queue[this.index + 1]).catch(() => { });
    const s = ready || { seek, ...this.stream(t, seek) };
    this.proc = s.proc; this.offset = s.seek;
    this.audio.play(s.res);
    this.seeking = false;
  }
  stream(t, seek) {
    const args = ['-hide_banner', '-loglevel', 'error', '-nostdin'];
    if (seek > 0) args.push('-ss', String(seek));
    args.push('-i', t.file, '-map', '0:a:0', '-vn');
    const copy = t.plain && this.volume === 100 && !seek; // already what Discord wants: not converted a second time
    if (copy) args.push('-c:a', 'copy', '-page_duration', '20000', '-f', 'ogg', 'pipe:1');
    else args.push('-af', [this.volume !== 100 && `volume=${(this.volume / 100).toFixed(2)}`, this.volume > 100 && 'alimiter=limit=0.95:level=false', 'aresample=48000:resampler=soxr:precision=28'].filter(Boolean).join(','), '-c:a', 'libopus', '-b:a', String(this.bitrate()), '-vbr', 'on', '-compression_level', '10', '-frame_duration', '20', '-application', 'audio', '-ar', '48000', '-ac', '2', '-page_duration', '20000', '-f', 'ogg', 'pipe:1');
    // page_duration: one packet per Ogg page. With the normal pages, loud songs at 384 kbps make packets that run over into
    // the next page; the reader in prism-media can't put those together, froze, and the song was skipped (always the same ones).
    const p = spawn(FFMPEG, args, { windowsHide: true });
    p.stderr.on('data', d => log.warn(`[ffmpeg] ${String(d).trim().slice(0, 300)}`));
    p.on('error', e => log.error('[ffmpeg] could not start', e.message));
    p.stdout.on('error', () => { });
    return { proc: p, res: createAudioResource(p.stdout, { inputType: StreamType.OggOpus, metadata: t }) };
  }
  kill() { if (this.proc) { this.proc.stdout.removeAllListeners('data'); this.proc.kill('SIGKILL'); this.proc = null; } }
  async next(auto = false) {
    if (auto && this.loop === 'track') return this.start(0);
    if (this.index + 1 < this.queue.length) { this.index++; this.start(); return this.announce(); }
    if (this.loop === 'queue' && this.queue.length) { this.index = 0; this.start(); return this.announce(); }
    // finished
    this.index = this.queue.length; this.drop(); this.kill(); this.audio.stop(true);
    await this.updateNp(true);
    clearTimeout(this.idleTimer);
    if (!settings(this.guild).music.stay) this.idleTimer = setTimeout(() => this.destroy('queue finished'), 3 * 60e3);
  }
  seekTo(sec) { this.seeking = true; this.start(Math.max(0, Math.min(sec, (this.current?.duration || 1e9) - 1))); }
  setVolume(v) { this.volume = v; if (this.current && !this.paused) this.seekTo(this.position); }
  destroy(why) {
    this.stopping = true; clearInterval(this.watch); clearTimeout(this.cut); this.drop(); this.kill(); this.audio.stop(true);
    try { this.conn?.destroy(); } catch { }
    clearTimeout(this.idleTimer); clearTimeout(this.aloneTimer);
    this.updateNp(true).catch(() => { });
    for (const t of this.queue) cleanup(t);
    players.delete(this.guild.id);
    if (why) log.info(`[music] ${this.guild.name}: left (${why})`);
  }
  controls(off) {
    const b = (id, ic, style = ButtonStyle.Secondary) => new ButtonBuilder().setCustomId('mu:' + id).setEmoji(icon(ic)).setStyle(style).setDisabled(!!off);
    return new ActionRowBuilder().addComponents(b('back', 'back'), b('pause', this.paused ? 'play' : 'pause'), b('skip', 'next'), b('loop', { off: 'loop', queue: 'loopall', track: 'loopone' }[this.loop]), b('stop', 'stop'));
  }
  // the whole message: song, bar and buttons in one box
  view(first = false) {
    const t = this.current, box = new ContainerBuilder().setAccentColor(this.current?.glow?.accent ?? COLOR.pink), say_ = x => new TextDisplayBuilder().setContent(x), flags = MessageFlags.IsComponentsV2;
    if (!t) return { flags, components: [box.addTextDisplayComponents(say_('that was the last song 🧸\n-# `/play` for more'))], files: [], attachments: [] };
    const pos = Math.min(this.position, t.duration || 1e9), d = t.duration || 0, files = [], next = this.queue[this.index + 1], left = this.queue.length - this.index - 1;
    const by = t.by ? this.guild.members.cache.get(t.by)?.displayName || 'someone' : '';
    let cover = t.coverUrl || null; if (!cover && t.cover) { if (first || !this.coverAt) { files.push(new AttachmentBuilder(t.cover, { name: 'cover' + path.extname(t.cover) })); cover = 'attachment://cover' + path.extname(t.cover); } else cover = this.coverAt; }
    const name = say_(`### ${esc(cut(t.title, 100))}\n${esc(cut([t.artist, t.album].filter(Boolean).join(' · '), 120)) || '-# '}${by ? `\n-# added by ${esc(by)}` : ''}`.replace('\n-# \n', '\n'));
    if (cover) box.addSectionComponents(new SectionBuilder().addTextDisplayComponents(name).setThumbnailAccessory(new ThumbnailBuilder().setURL(cover))); else box.addTextDisplayComponents(name);
    const extra = [this.paused ? 'paused' : '', this.volume !== 100 ? `volume ${this.volume}%` : '', next ? `next: ${esc(cut(next.title, 45))}${left > 1 ? ` (+${left - 1})` : ''}` : ''].filter(Boolean).join(' · ');
    box.addTextDisplayComponents(say_(`${d ? `${bar(pos / d, 9, t.glow?.hue)}  ${clock(pos)} / ${clock(d)}` : `-# ${clock(pos)}`}${extra ? `\n-# ${extra}` : ''}`));
    box.addActionRowComponents(this.controls());
    return { flags, components: [box], files, allowedMentions: { parse: [] } };
  }
  remember(m) { // the address of the cover once it is on Discord, so it isn't sent again with every update
    const find = o => { if (!o || typeof o !== 'object') return null; if (typeof o.media?.url === 'string' && o.media.url.startsWith('https://')) return o.media.url; for (const v of Object.values(o)) { const r = find(v); if (r) return r; } return null; };
    const t = this.current; this.coverAt = find((m?.components || []).map(c => c.toJSON ? c.toJSON() : c)) || (t?.cover ? 'attachment://cover' + path.extname(t.cover) : null);
  }
  async announce() {
    if (!this.text || !settings(this.guild).music.announce) return;
    const old = this.npMsg; this.npMsg = null; this.coverAt = null; if (old) old.delete().catch(() => { });
    const t = this.current; if (t && t.glow === undefined) { t.glow = null; const src = t.cover || t.coverUrl; if (src) { t.glow = await glow(src).catch(() => null); if (t.glow) await barColour(t.glow.hue); } if (t !== this.current) return; }
    const m = await this.text.send(this.view(true)).catch(e => { log.warn('[music] card:', e.message); return null; });
    if (t !== this.current) return m?.delete().catch(() => { }); this.npMsg = m; this.remember(m);
  }
  async updateNp(done) {
    const m = this.npMsg; if (!m) return; if (done && this.current) { this.npMsg = null; return m.delete().catch(() => { }); }
    const v = this.view(); if (v.files.length === 0 && this.current) delete v.files; await m.edit(v).catch(() => { }); if (done) this.npMsg = null;
  }
}
function cleanup(t) { if (t) t.gone = true; if (t && !t.file) return; if (t?.dir) return drop(t.dir); if (t?.temp) { fsp.unlink(t.file).catch(() => { }); if (t.cover) fsp.unlink(t.cover).catch(() => { }); } }
const get = guild => players.get(guild.id);

async function needVoice(i, join = true) {
  const vc = i.member.voice.channel;
  if (!vc) { fail(i, 'Join a voice channel first.'); return null; }
  if (games.has(i.guild.id)) { fail(i, 'A round of `/guess` is running. Wait until it\'s over.'); return null; }
  const p = get(i.guild);
  if (p?.channel && p.channel.id !== vc.id && p.current && !isOwner(i.user.id) && !i.member.permissions.has(P.MoveMembers)) { fail(i, `I'm already playing in ${p.channel}.`); return null; }
  if (!vc.joinable || !vc.speakable) { fail(i, `I can't join or speak in ${vc}.`); return null; }
  return vc;
}
function canControl(i) {
  const p = get(i.guild); if (!p) { fail(i, 'Nothing is playing.'); return null; }
  const dj = settings(i.guild).music.djRole, staff = i.member.permissions.has(P.ManageChannels) || isOwner(i.user.id);
  if (!staff && dj && !i.member.roles.cache.has(dj) && p.current?.by !== i.user.id) { fail(i, `You need <@&${dj}> for that.`); return null; }
  if (!staff && p.channel && i.member.voice.channelId !== p.channel.id) { fail(i, `Join ${p.channel} first.`); return null; }
  return p;
}
export async function enqueue(guild, vc, textChannel, tracks, playNext = false) {
  if (games.has(guild.id)) throw new Error('a round of /guess is running');
  let p = get(guild); if (!p) { p = new Player(guild); players.set(guild.id, p); }
  p.stopping = false; p.text = textChannel || p.text;
  await p.connect(vc);
  const idle = !p.current;
  if (playNext && !idle) p.queue.splice(p.index + 1, 0, ...tracks); else p.queue.push(...tracks);
  if (idle) { p.start(); await p.announce(); }
  return { p, started: idle };
}
function playedMsg(r, tracks) {
  const t = tracks[0];
  return r.started ? `▶️ playing **${esc(cut(t.title, 100))}**${t.artist ? ` · ${esc(t.artist)}` : ''}${tracks.length > 1 ? ` (+${tracks.length - 1} more)` : ''}`
    : `➕ added **${esc(cut(t.title, 100))}**${tracks.length > 1 ? ` and ${tracks.length - 1} more` : ''} · position ${r.p.queue.indexOf(t) + 1}`;
}
// the last songs of this server, offered when somebody opens /play and hasn't typed anything yet
function remember(g, t) { const q = t.url || t.q; db.kvSet('played:' + g, [{ q, title: cut(t.title, 70), artist: cut(t.artist || '', 25) }, ...db.kvGet('played:' + g, []).filter(x => x.q !== q)].slice(0, 25)); }
const timeArg = s => { if (/^\d+$/.test(s)) return +s; const p = s.split(':').map(Number); return p.some(isNaN) ? null : p.reduce((a, b) => a * 60 + b, 0); };

export function register() {
  const fileOpt = (o, n, req) => o.setName(n).setDescription('An audio file: mp3, m4a, wav, flac, ogg…').setRequired(!!req);
  B.slash(new S().setName('play').setDescription('Play a song in your voice channel: a link, a song name or a file')
    .addStringOption(o => o.setName('song').setDescription('Just the name of a song, or a link or playlist from YouTube, SoundCloud (Spotify: songs)').setMaxLength(500).setAutocomplete(true))
    .addAttachmentOption(o => fileOpt(o, 'file'))
    .addAttachmentOption(o => fileOpt(o, 'file2')).addAttachmentOption(o => fileOpt(o, 'file3')).addAttachmentOption(o => fileOpt(o, 'file4')).addAttachmentOption(o => fileOpt(o, 'file5'))
    .addBooleanOption(o => o.setName('next').setDescription('Play it right after the current song')), async i => {
    const files = ['file', 'file2', 'file3', 'file4', 'file5'].map(k => i.options.getAttachment(k)).filter(Boolean), song = i.options.getString('song')?.trim();
    if (!files.length && !song) return fail(i, 'Paste a link, type a song name, or upload a file.');
    const vc = await needVoice(i); if (!vc) return;
    await i.deferReply();
    const tracks = [];
    try {
      for (const a of files) {
        if (a.size > config.maxUploadMB * 1048576) throw new Error(`${a.name} is bigger than ${config.maxUploadMB} MB`);
        if (!(a.contentType || '').match(/audio|video\/(mp4|webm|ogg)/) && !AUDIO.has(path.extname(a.name).toLowerCase())) throw new Error(`${a.name} isn't an audio file`);
        tracks.push(await download(a.url, a.name, i.user.id));
      }
      if (song) {
        if (song.startsWith('b:')) { const row = libTrack(song.slice(2)); if (!row) throw new Error('that song isn\'t in the library anymore'); tracks.push(await fromLib(row, i.user.id)); }
        else if (song.startsWith('al:') || song.startsWith('ar:')) {
          const [kind, ...rest] = song.split(':'); const rows = kind === 'al' ? libAlbum(...rest.join(':').split('\u0001')) : libArtist(rest.join(':'));
          for (const r of rows.slice(0, 200)) tracks.push(await fromLib(r, i.user.id));
        } else if (isList(song)) { const l = (await songList(song)).map(t => ({ ...t, by: i.user.id, temp: true, source: 'web', cover: null, quality: '' })); tracks.push(...l); }
        else if (/^dz:\d+$/.test(song)) tracks.push(await fromWeb(song, i.user.id));
        else if (/^https?:\/\//i.test(song)) {
          if (NO_STREAMING.test(song)) throw new Error('Apple Music, Deezer and Tidal links don\'t work. Type the name of the song instead');
          tracks.push(songSite(song) ? await fromWeb(song, i.user.id) : await download(song, '', i.user.id));
        } else { const row = config.brewDirs.length ? searchLibrary(song, 1)[0] : null; tracks.push(row ? await fromLib(row, i.user.id) : await fromWeb(song, i.user.id)); }
      }
    } catch (e) { tracks.forEach(cleanup); return say(i, `❌ ${e.message}`, { color: COLOR.bad }); }
    if (!tracks.length) return say(i, '❌ Nothing to play.', { color: COLOR.bad });
    const r = await enqueue(i.guild, vc, i.channel, tracks, i.options.getBoolean('next')).catch(e => ({ error: e.message }));
    if (r.error) { tracks.forEach(cleanup); return say(i, `❌ ${r.error}`, { color: COLOR.bad }); }
    log.info(`[music] ${i.guild.name}: ${i.user.tag} added ${tracks.length} (${tracks.map(t => t.title).join(', ').slice(0, 200)}) · ${tracks[0].quality || '?'}${tracks[0].plain ? ', untouched' : `, sent at ${Math.round(r.p.bitrate() / 1000)}`}`);
    for (const t of tracks.slice(0, 5)) if (t.source === 'web' && (t.url || t.q)?.length <= 100) remember(i.guild.id, t);
    if (r.started && tracks.length === 1 && r.p.npMsg && i.deleteReply) return i.deleteReply().catch(() => { }); // the card says it all
    say(i, playedMsg(r, tracks), { color: COLOR.ok });
  }, {
    auto: async i => {
      const q = i.options.getFocused(); if (/^https?:/i.test(q)) return [];
      const rows = config.brewDirs.length ? searchLibrary(q, 12) : [], out = rows.map(r => ({ name: `${r.title}${r.artist ? ' · ' + r.artist : ''}${r.album ? ' — ' + r.album : ''}`, value: 'b:' + r.id }));
      if (q && rows[0]?.album) out.push({ name: `💿 whole album: ${rows[0].album}`, value: `al:${rows[0].album}\u0001${rows[0].artist || ''}`.slice(0, 100) });
      if (q && rows[0]?.artist) out.push({ name: `🎤 everything by ${rows[0].artist}`, value: `ar:${rows[0].artist}`.slice(0, 100) });
      if (!q.trim()) return db.kvGet('played:' + i.guild.id, []).slice(0, 25).map(t => ({ name: cut(`🕘 ${t.title}${t.artist ? ' · ' + t.artist : ''}`, 100), value: t.q }));
      if (q.trim().length < 2) return out;
      const found = await songsLike(q.trim(), 12, 1800); // picking one says exactly which song: right version, right cover
      return [{ name: cut(`🔎 ${q}`, 100), value: q.slice(0, 100) }, ...out, ...found.map(t => ({ name: cut(`${t.title} · ${t.artist}`, 100), value: 'dz:' + t.id }))].slice(0, 25);
    },
  });
  B.menu(new CM().setName('Play in voice').setType(ApplicationCommandType.Message), async i => {
    const audio = i.targetMessage.attachments.filter(a => (a.contentType || '').startsWith('audio') || AUDIO.has(path.extname(a.name).toLowerCase()));
    if (!audio.size) return fail(i, 'That message has no audio files.');
    const vc = await needVoice(i); if (!vc) return;
    await i.deferReply();
    const tracks = []; for (const a of audio.values()) tracks.push(await download(a.url, a.name, i.user.id).catch(() => null));
    const ok_ = tracks.filter(Boolean); if (!ok_.length) return say(i, '❌ I couldn\'t load those files.', { color: COLOR.bad });
    const r = await enqueue(i.guild, vc, i.channel, ok_).catch(e => ({ error: e.message })); if (r.error) return say(i, `❌ ${r.error}`, { color: COLOR.bad });
    say(i, playedMsg(r, ok_), { color: COLOR.ok });
  });

  const simple = (name, desc, fn, extra = x => x) => B.slash(extra(new S().setName(name).setDescription(desc)), async i => { const p = canControl(i); if (p) await fn(i, p); });
  simple('skip', 'Skip to the next song', async (i, p) => { const t = p.current; await p.next(); say(i, `⏭️ skipped **${esc(cut(t?.title || '', 100))}**`); });
  simple('pause', 'Pause the music', (i, p) => { p.audio.pause(); p.updateNp(); say(i, '⏸️ paused'); });
  simple('resume', 'Keep playing', (i, p) => { p.audio.unpause(); p.updateNp(); say(i, '▶️ playing'); });
  simple('stop', 'Stop and leave the voice channel', (i, p) => { p.destroy('stopped'); say(i, '⏹️ stopped. bye 🧸'); });
  simple('clearqueue', 'Remove every song after the current one', (i, p) => { const gone = p.queue.splice(p.index + 1); gone.forEach(cleanup); say(i, `🧹 removed ${gone.length} songs`); });
  simple('shuffle', 'Shuffle the songs that are coming up', (i, p) => { const rest = p.queue.splice(p.index + 1).sort(() => Math.random() - 0.5); p.queue.push(...rest); say(i, `🔀 shuffled ${rest.length} songs`); });
  simple('volume', 'Change the volume', (i, p) => { const v = i.options.getInteger('percent'); p.setVolume(v); p.updateNp(); say(i, `🔊 volume ${v}%`); }, b => b.addIntegerOption(o => o.setName('percent').setDescription('1–200 (100 = the file as it is)').setRequired(true).setMinValue(1).setMaxValue(200)));
  simple('loop', 'Repeat the song or the queue', (i, p) => { p.loop = i.options.getString('mode'); p.updateNp(); say(i, { off: '➡️ no loop', track: '🔂 looping this song', queue: '🔁 looping the queue' }[p.loop]); },
    b => b.addStringOption(o => o.setName('mode').setDescription('Mode').setRequired(true).addChoices({ name: 'off', value: 'off' }, { name: 'this song', value: 'track' }, { name: 'whole queue', value: 'queue' })));
  simple('seek', 'Jump to a time in the song', (i, p) => { const t = timeArg(i.options.getString('time')); if (t == null) return fail(i, 'Use a time like `1:23` or `83`.'); p.seekTo(t); say(i, `⏩ jumped to ${clock(t)}`); },
    b => b.addStringOption(o => o.setName('time').setDescription('e.g. 1:23').setRequired(true)));
  simple('remove', 'Remove a song from the queue', (i, p) => { const n = i.options.getInteger('position') - 1; if (n <= p.index || n >= p.queue.length) return fail(i, 'Pick a song that\'s coming up (see /queue).'); const [t] = p.queue.splice(n, 1); cleanup(t); say(i, `🗑️ removed **${esc(t.title)}**`); },
    b => b.addIntegerOption(o => o.setName('position').setDescription('Number from /queue').setRequired(true).setMinValue(1)));
  simple('move', 'Move a song in the queue', (i, p) => { const a = i.options.getInteger('from') - 1, b = i.options.getInteger('to') - 1; if ([a, b].some(n => n <= p.index || n >= p.queue.length)) return fail(i, 'Both positions must be songs that are coming up.'); const [t] = p.queue.splice(a, 1); p.queue.splice(b, 0, t); say(i, `↕️ moved **${esc(t.title)}** to ${b + 1}`); },
    b => b.addIntegerOption(o => o.setName('from').setDescription('From').setRequired(true).setMinValue(1)).addIntegerOption(o => o.setName('to').setDescription('To').setRequired(true).setMinValue(1)));
  B.slash(new S().setName('nowplaying').setDescription('What\'s playing in voice right now'), async i => {
    const p = get(i.guild); if (!p?.current) return fail(i, 'Nothing is playing. (For what someone hears in Brew: `/brew nowplaying`.)');
    const at = p.coverAt; p.coverAt = null; const v = p.view(true); p.coverAt = at; say(i, v);
  });
  B.slash(new S().setName('queue').setDescription('The songs coming up').addIntegerOption(o => o.setName('page').setDescription('Page').setMinValue(1)), async i => {
    const p = get(i.guild); if (!p?.queue.length) return fail(i, 'The queue is empty.');
    const per = 15, page = (i.options.getInteger('page') || 1) - 1, list = p.queue.slice(page * per, page * per + per);
    const total = p.queue.slice(p.index).reduce((a, t) => a + (t.duration || 0), 0) - p.position;
    say(i, embed(list.map((t, k) => { const n = page * per + k; return `${n === p.index ? '▶️' : `\`${n + 1}.\``} ${n === p.index ? '**' : ''}${esc(cut(t.title, 60))}${t.artist ? ` · ${esc(cut(t.artist, 30))}` : ''}${n === p.index ? '**' : ''} \`${clock(t.duration)}\``; }).join('\n') || 'Nothing on this page.',
      { title: `queue · ${p.queue.length} songs`, footer: `page ${page + 1}/${Math.ceil(p.queue.length / per)} · ${clock(Math.max(0, total))} left · loop ${p.loop}` }));
  });
  B.slash(new S().setName('join').setDescription('Bring bear into your voice channel'), async i => {
    const vc = await needVoice(i); if (!vc) return;
    let p = get(i.guild); if (!p) { p = new Player(i.guild); players.set(i.guild.id, p); } p.text = i.channel; p.stopping = false;
    await i.deferReply(); await p.connect(vc).then(() => say(i, `🧸 joined ${vc}. \`/play\` something!`)).catch(e => say(i, `❌ ${e.message}`));
  });
  B.slash(new S().setName('music').setDescription('Music settings').setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand(s => s.setName('stay').setDescription('Stay in voice when the queue ends (24/7)').addBooleanOption(o => o.setName('on').setDescription('On').setRequired(true)))
    .addSubcommand(s => s.setName('quality').setDescription('Put your voice channel on the best sound this server allows'))
    .addSubcommand(s => s.setName('djrole').setDescription('Only this role can skip/stop other people\'s songs').addRoleOption(o => o.setName('role').setDescription('Empty = everyone')))
    .addSubcommand(s => s.setName('announce').setDescription('Post a now-playing card for every song').addBooleanOption(o => o.setName('on').setDescription('On').setRequired(true)))
    .addSubcommand(s => s.setName('volume').setDescription('Default volume').addIntegerOption(o => o.setName('percent').setDescription('1–200').setRequired(true).setMinValue(1).setMaxValue(200))), async i => {
    const sub = i.options.getSubcommand();
    if (sub === 'quality') {
      const vc = i.member.voice?.channel, max = i.guild.maximumBitrate || 96000; if (!vc) return fail(i, 'Join the voice channel first.'); if (!vc.manageable) return fail(i, `I can't change ${vc}. I need Manage Channels there.`);
      const was = vc.bitrate || 64000; if (was < max) await vc.setBitrate(max, `${i.user.tag}: /music quality`); const p = get(i.guild); if (p?.current && !p.paused && p.channel?.id === vc.id && !p.current.plain) p.seekTo(p.position);
      return ok(i, was < max ? `${vc} went from **${Math.round(was / 1000)}** to **${Math.round(max / 1000)} kbps**, the best this server allows.` : `${vc} is already on **${Math.round(max / 1000)} kbps**, the best this server allows.`);
    }
    update(i.guild, s => { if (sub === 'stay') s.music.stay = i.options.getBoolean('on'); if (sub === 'djrole') s.music.djRole = i.options.getRole('role')?.id || null; if (sub === 'announce') s.music.announce = i.options.getBoolean('on'); if (sub === 'volume') s.music.volume = i.options.getInteger('percent'); });
    const m = settings(i.guild).music; ok(i, `stay 24/7: **${m.stay ? 'on' : 'off'}** · DJ role: ${m.djRole ? `<@&${m.djRole}>` : 'everyone'} · now-playing cards: **${m.announce ? 'on' : 'off'}** · default volume **${m.volume}%**\n-# \`/music quality\` puts your voice channel on the best sound this server allows`);
  });

  B.button('mu', async (i, act) => {
    const p = get(i.guild); if (!p?.current) { await i.deferUpdate(); return i.message?.delete?.().catch(() => { }); }
    if (!isOwner(i.user.id) && !i.member.permissions.has(P.ManageChannels) && i.member.voice.channelId !== p.channel?.id) return fail(i, 'Join the voice channel to use the buttons.');
    if (act === 'pause') p.paused ? p.audio.unpause() : p.audio.pause();
    if (act === 'skip') { await i.deferUpdate(); await p.next(); if (p.npMsg?.id !== i.message.id) i.message.delete?.().catch(() => { }); return; }
    if (act === 'back') { if (p.position > 5 || p.index === 0) p.seekTo(0); else { p.index--; p.start(); await i.deferUpdate(); return p.announce(); } }
    if (act === 'stop') { await i.deferUpdate(); p.destroy('stopped'); return i.message?.delete?.().catch(() => { }); }
    if (act === 'loop') p.loop = { off: 'queue', queue: 'track', track: 'off' }[p.loop];
    if (act === 'shuffle') { const rest = p.queue.splice(p.index + 1).sort(() => Math.random() - 0.5); p.queue.push(...rest); }
    if (act === 'back10') p.seekTo(p.position - 10);
    if (act === 'fwd10') p.seekTo(p.position + 10);
    if (act === 'voldown') p.setVolume(Math.max(10, p.volume - 10));
    if (act === 'volup') p.setVolume(Math.min(200, p.volume + 10));
    if (p.npMsg?.id !== i.message.id) { await i.deferUpdate(); return p.updateNp(); }
    const v = p.view(); if (!v.files.length) delete v.files; await i.update(v).catch(() => { });
  });

  // leave when alone for 2 minutes (unless "stay" is on)
  B.on('voiceStateUpdate', (a, b) => {
    const p = players.get((a.guild || b.guild).id); if (!p?.channel) return;
    if (b.id === B.client.user.id && !b.channelId) return p.destroy('disconnected');
    const humans = p.channel.members.filter(m => !m.user.bot).size;
    clearTimeout(p.aloneTimer);
    if (!humans && !settings(p.guild).music.stay) p.aloneTimer = setTimeout(() => { if (!p.channel?.members.filter(m => !m.user.bot).size) p.destroy('everyone left'); }, 2 * 60e3);
  });
  // keep the now-playing card's progress bar moving
  B.every(15e3, async () => { for (const p of players.values()) if (p.current && !p.paused) await p.updateNp(); }, 'np cards');
  // old downloads
  B.every(3600e3, async () => {
    const inUse = new Set([...players.values()].flatMap(p => p.queue.flatMap(t => [t.file, t.cover])));
    await tidy(inUse);
    for (const f of await fsp.readdir(CACHE).catch(() => [])) { if (f === 'media' || f === 'yt-dlp') continue; const full = path.join(CACHE, f); const st = await fsp.stat(full).catch(() => null); if (st && Date.now() - st.mtimeMs > 6 * 3600e3 && !inUse.has(full)) await fsp.unlink(full).catch(() => { }); }
  }, 'cache cleanup');

  B.cmd('music', 'music — what plays where', () => [...players.values()].map(p => `${p.guild.name}: ${p.current ? `${p.paused ? '⏸' : '▶'} ${p.current.title} (${clock(p.position)}/${clock(p.current.duration)})` : 'idle'} · ${p.queue.length} in queue · #${p.channel?.name || '?'}`).join('\n') || 'nothing is playing anywhere');
  B.cmd('skip', 'skip <guildId> — skip the song', async ([g]) => { const p = players.get(g); if (!p) return 'nothing playing there'; await p.next(); return 'skipped'; });
  B.cmd('stop', 'stop <guildId> — stop music and leave', ([g]) => { const p = players.get(g); if (!p) return 'nothing playing there'; p.destroy('stopped from the terminal'); return 'stopped'; });
  B.cmd('pause', 'pause <guildId> — pause/resume', ([g]) => { const p = players.get(g); if (!p) return 'nothing playing there'; p.paused ? p.audio.unpause() : p.audio.pause(); return p.paused ? 'paused' : 'playing'; });
  B.cmd('volume', 'volume <guildId> <1-200>', ([g, v]) => { const p = players.get(g); if (!p) return 'nothing playing there'; p.setVolume(Math.max(1, Math.min(200, +v || 100))); return `volume ${p.volume}%`; });
  B.cmd('playbrew', 'playbrew <guildId> <voiceChannelId> <search> — play a Brew song in a voice channel', async ([g, vcId, ...q]) => {
    const guild = B.client.guilds.cache.get(g), vc = guild?.channels.cache.get(vcId); if (!vc?.isVoiceBased()) return 'no such voice channel';
    const row = searchLibrary(q.join(' '), 1)[0]; if (!row) return 'not found in the Brew library';
    const r = await enqueue(guild, vc, null, [await fromLib(row, null)]); return r.started ? `playing ${row.title}` : `queued ${row.title}`;
  });
}
export function musicStatus() { return [...players.values()].map(p => ({ guild: p.guild.id, guildName: p.guild.name, channel: p.channel?.name, playing: p.current ? { title: p.current.title, artist: p.current.artist, sound: [p.current.quality, p.current.plain && p.volume === 100 ? 'sent untouched' : `sent at ${Math.round(p.bitrate() / 1000)} kbps`].filter(Boolean).join(' · '), pos: Math.round(p.position), dur: Math.round(p.current.duration || 0), paused: p.paused } : null, queue: p.queue.length - p.index, volume: p.volume, loop: p.loop })); }
