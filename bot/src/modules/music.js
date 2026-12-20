// Music: upload an mp3 / m4a / wav / flac (or pick a song from your Brew library, or paste a direct audio link) and bear
// plays it in your voice channel. ffmpeg turns it straight into Opus at the channel's full bitrate (no extra steps).
import { SlashCommandBuilder as S, ContextMenuCommandBuilder as CM, ApplicationCommandType, PermissionFlagsBits as P, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } from 'discord.js';
import { joinVoiceChannel, createAudioPlayer, createAudioResource, StreamType, AudioPlayerStatus, VoiceConnectionStatus, entersState, NoSubscriberBehavior } from '@discordjs/voice';
import ffmpegPath from 'ffmpeg-static';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { parseFile } from 'music-metadata';
import { B } from '../bear.js';
import { settings, update } from '../db.js';
import { config, isOwner } from '../config.js';
import { embed, ok, fail, say, clock, cut, esc, COLOR } from '../util.js';
import { log } from '../log.js';
import { searchLibrary, libTrack, libAlbum, libArtist, AUDIO } from '../library.js';

const CACHE = path.join(config.dataDir, 'cache');
fs.mkdirSync(CACHE, { recursive: true });
const FFMPEG = process.env.FFMPEG_PATH || ffmpegPath || 'ffmpeg';
export const players = new Map(); // guildId → Player

/* ---------------- getting songs ---------------- */
const NO_STREAMING = /(?:youtube\.com|youtu\.be|spotify\.com|soundcloud\.com|music\.apple\.com|deezer\.com|tidal\.com)/i;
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
    file, temp: !!o.temp, cover, by: o.by, source: o.source || 'upload',
    title: c.title || base, artist: c.artist || c.albumartist || '', album: c.album || '', duration: f.duration || 0,
    quality: [f.codec || f.container, f.sampleRate ? `${(f.sampleRate / 1000).toFixed(1)} kHz` : '', f.bitsPerSample ? `${f.bitsPerSample}-bit` : '', f.lossless ? 'lossless' : f.bitrate ? `${Math.round(f.bitrate / 1000)} kbps` : ''].filter(Boolean).join(' · '),
  };
}
const fromLib = (row, by) => trackFromFile(row.path, { by, source: 'brew' });

/* ---------------- the player for one server ---------------- */
class Player {
  constructor(guild) {
    this.guild = guild; this.queue = []; this.index = 0; this.loop = 'off'; this.volume = settings(guild).music.volume || 100;
    this.conn = null; this.proc = null; this.offset = 0; this.text = null; this.npMsg = null; this.idleTimer = null; this.aloneTimer = null; this.stopping = false;
    this.audio = createAudioPlayer({ behaviors: { noSubscriber: NoSubscriberBehavior.Pause } });
    this.audio.on(AudioPlayerStatus.Idle, () => { if (!this.stopping && !this.seeking && this.current) this.next(true); });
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
  bitrate() { const ch = this.channel; return Math.min(Math.max(ch?.bitrate || 96000, 96000), 384000); }
  start(seek = 0) {
    const t = this.current; if (!t) return;
    this.kill();
    clearTimeout(this.idleTimer);
    const args = ['-hide_banner', '-loglevel', 'error', '-nostdin'];
    if (seek > 0) args.push('-ss', String(seek));
    args.push('-i', t.file, '-map', '0:a:0', '-vn');
    if (this.volume !== 100) args.push('-af', `volume=${(this.volume / 100).toFixed(2)}`);
    args.push('-c:a', 'libopus', '-b:a', String(this.bitrate()), '-vbr', 'on', '-compression_level', '10', '-frame_duration', '20', '-application', 'audio', '-ar', '48000', '-ac', '2', '-f', 'ogg', 'pipe:1');
    const p = this.proc = spawn(FFMPEG, args, { windowsHide: true });
    p.stderr.on('data', d => log.warn(`[ffmpeg] ${String(d).trim().slice(0, 300)}`));
    p.on('error', e => log.error('[ffmpeg] could not start', e.message));
    p.stdout.on('error', () => { });
    this.offset = seek;
    this.audio.play(createAudioResource(p.stdout, { inputType: StreamType.OggOpus, metadata: t }));
    this.seeking = false;
  }
  kill() { if (this.proc) { this.proc.stdout.removeAllListeners('data'); this.proc.kill('SIGKILL'); this.proc = null; } }
  async next(auto = false) {
    if (auto && this.loop === 'track') return this.start(0);
    if (this.index + 1 < this.queue.length) { this.index++; this.start(); return this.announce(); }
    if (this.loop === 'queue' && this.queue.length) { this.index = 0; this.start(); return this.announce(); }
    // finished
    this.index = this.queue.length; this.kill(); this.audio.stop(true);
    await this.updateNp(true);
    clearTimeout(this.idleTimer);
    if (!settings(this.guild).music.stay) this.idleTimer = setTimeout(() => this.destroy('queue finished'), 3 * 60e3);
  }
  seekTo(sec) { this.seeking = true; this.start(Math.max(0, Math.min(sec, (this.current?.duration || 1e9) - 1))); }
  setVolume(v) { this.volume = v; if (this.current && !this.paused) this.seekTo(this.position); }
  destroy(why) {
    this.stopping = true; this.kill(); this.audio.stop(true);
    try { this.conn?.destroy(); } catch { }
    clearTimeout(this.idleTimer); clearTimeout(this.aloneTimer);
    this.updateNp(true).catch(() => { });
    for (const t of this.queue) cleanup(t);
    players.delete(this.guild.id);
    if (why) log.info(`[music] ${this.guild.name}: left (${why})`);
  }
  controls(off) {
    const b = (id, emoji, style = ButtonStyle.Secondary) => new ButtonBuilder().setCustomId('mu:' + id).setEmoji(emoji).setStyle(style).setDisabled(!!off);
    return [new ActionRowBuilder().addComponents(b('back', '⏮️'), b('pause', this.paused ? '▶️' : '⏸️', ButtonStyle.Primary), b('skip', '⏭️'), b('stop', '⏹️', ButtonStyle.Danger), b('loop', this.loop === 'track' ? '🔂' : '🔁', this.loop === 'off' ? ButtonStyle.Secondary : ButtonStyle.Success)),
      new ActionRowBuilder().addComponents(b('back10', '⏪'), b('fwd10', '⏩'), b('shuffle', '🔀'), b('voldown', '🔉'), b('volup', '🔊'))];
  }
  card() {
    const t = this.current; if (!t) return { embed: embed('the queue is empty 🧸 · `/play` to add songs', { color: COLOR.info }), files: [] };
    const pos = this.position, d = t.duration || 0, n = 18, f = d ? Math.min(n, Math.round(pos / d * n)) : 0;
    const files = t.cover ? [new AttachmentBuilder(t.cover, { name: 'cover' + path.extname(t.cover) })] : [];
    const up = this.queue.slice(this.index + 1, this.index + 4).map((x, k) => `\`${this.index + k + 2}.\` ${cut(x.title, 45)}${x.artist ? ` · ${cut(x.artist, 25)}` : ''}`).join('\n');
    return {
      files, embed: embed(`**${esc(cut(t.title, 120))}**${t.artist ? `\n${esc(t.artist)}` : ''}${t.album ? ` · *${esc(cut(t.album, 60))}*` : ''}\n\n\`${clock(pos)}\` ${'▬'.repeat(f)}🔘${'▬'.repeat(n - f)} \`${clock(d)}\`\n${this.paused ? '⏸️ paused' : '▶️ playing'} · 🔊 ${this.volume}% · ${this.loop === 'off' ? 'no loop' : this.loop === 'track' ? '🔂 song' : '🔁 queue'} · ${Math.round(this.bitrate() / 1000)} kbps opus${t.quality ? `\n-# file: ${t.quality}` : ''}${up ? `\n\n**up next**\n${up}` : ''}`,
        { title: t.source === 'brew' ? '☕ from Brew' : '🎵 now playing', thumb: t.cover ? 'attachment://cover' + path.extname(t.cover) : null, footer: `${this.index + 1} of ${this.queue.length}${t.by ? ' · added by ' + (this.guild.members.cache.get(t.by)?.displayName || 'someone') : ''}`, color: COLOR.pink }),
    };
  }
  async announce() {
    if (!this.text || !settings(this.guild).music.announce) return;
    const c = this.card();
    if (this.npMsg) await this.npMsg.edit({ components: this.controls(true) }).catch(() => { });
    this.npMsg = await this.text.send({ embeds: [c.embed], files: c.files, components: this.controls() }).catch(() => null);
  }
  async updateNp(done) { if (this.npMsg) { const c = this.card(); await this.npMsg.edit({ embeds: [c.embed], components: this.controls(done), ...(done ? { files: [], attachments: [] } : {}) }).catch(() => { }); } }
}
function cleanup(t) { if (t?.temp) { fsp.unlink(t.file).catch(() => { }); if (t.cover) fsp.unlink(t.cover).catch(() => { }); } }
const get = guild => players.get(guild.id);

async function needVoice(i, join = true) {
  const vc = i.member.voice.channel;
  if (!vc) { fail(i, 'Join a voice channel first.'); return null; }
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
const timeArg = s => { if (/^\d+$/.test(s)) return +s; const p = s.split(':').map(Number); return p.some(isNaN) ? null : p.reduce((a, b) => a * 60 + b, 0); };

export function register() {
  const fileOpt = (o, n, req) => o.setName(n).setDescription('An audio file: mp3, m4a, wav, flac, ogg…').setRequired(!!req);
  B.slash(new S().setName('play').setDescription('Play a song in your voice channel: upload a file, pick from Brew, or paste a link')
    .addAttachmentOption(o => fileOpt(o, 'file'))
    .addStringOption(o => o.setName('song').setDescription('A song from the Brew library').setAutocomplete(true))
    .addStringOption(o => o.setName('link').setDescription('A direct link to an audio file'))
    .addAttachmentOption(o => fileOpt(o, 'file2')).addAttachmentOption(o => fileOpt(o, 'file3')).addAttachmentOption(o => fileOpt(o, 'file4')).addAttachmentOption(o => fileOpt(o, 'file5'))
    .addBooleanOption(o => o.setName('next').setDescription('Play it right after the current song')), async i => {
    const files = ['file', 'file2', 'file3', 'file4', 'file5'].map(k => i.options.getAttachment(k)).filter(Boolean), song = i.options.getString('song'), link = i.options.getString('link');
    if (!files.length && !song && !link) return fail(i, 'Upload a file, pick a `song` from Brew, or paste a `link`.');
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
        } else { const row = searchLibrary(song, 1)[0]; if (!row) throw new Error('I couldn\'t find that in the Brew library'); tracks.push(await fromLib(row, i.user.id)); }
      }
      if (link) {
        if (NO_STREAMING.test(link)) throw new Error('streaming sites like YouTube or Spotify don\'t work: upload the file instead, or add it to your Brew library');
        if (!/^https?:\/\//.test(link)) throw new Error('that isn\'t a link');
        tracks.push(await download(link, '', i.user.id));
      }
    } catch (e) { tracks.forEach(cleanup); return say(i, `❌ ${e.message}`, { color: COLOR.bad }); }
    if (!tracks.length) return say(i, '❌ Nothing to play.', { color: COLOR.bad });
    const r = await enqueue(i.guild, vc, i.channel, tracks, i.options.getBoolean('next')).catch(e => ({ error: e.message }));
    if (r.error) { tracks.forEach(cleanup); return say(i, `❌ ${r.error}`, { color: COLOR.bad }); }
    log.info(`[music] ${i.guild.name}: ${i.user.tag} added ${tracks.length} (${tracks.map(t => t.title).join(', ').slice(0, 200)})`);
    say(i, playedMsg(r, tracks), { color: COLOR.ok });
  }, {
    auto: i => {
      const q = i.options.getFocused(), rows = searchLibrary(q, 22), out = rows.map(r => ({ name: `${r.title}${r.artist ? ' · ' + r.artist : ''}${r.album ? ' — ' + r.album : ''}`, value: 'b:' + r.id }));
      if (q && rows[0]?.album) out.push({ name: `💿 whole album: ${rows[0].album}`, value: `al:${rows[0].album}\u0001${rows[0].artist || ''}`.slice(0, 100) });
      if (q && rows[0]?.artist) out.push({ name: `🎤 everything by ${rows[0].artist}`, value: `ar:${rows[0].artist}`.slice(0, 100) });
      if (!rows.length) out.push({ name: config.brewDirs.length ? 'nothing found in the Brew library' : 'the Brew library isn\'t set up (BREW_MUSIC_DIRS in .env)', value: q || 'none' });
      return out;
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
    const c = p.card(); say(i, { embeds: [c.embed], files: c.files, components: p.controls() });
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
  B.slash(new S().setName('leave').setDescription('Make bear leave the voice channel'), async i => { const p = canControl(i); if (!p) return; p.destroy('asked to leave'); say(i, 'bye 🧸'); });
  B.slash(new S().setName('music').setDescription('Music settings').setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand(s => s.setName('stay').setDescription('Stay in voice when the queue ends (24/7)').addBooleanOption(o => o.setName('on').setDescription('On').setRequired(true)))
    .addSubcommand(s => s.setName('djrole').setDescription('Only this role can skip/stop other people\'s songs').addRoleOption(o => o.setName('role').setDescription('Empty = everyone')))
    .addSubcommand(s => s.setName('announce').setDescription('Post a now-playing card for every song').addBooleanOption(o => o.setName('on').setDescription('On').setRequired(true)))
    .addSubcommand(s => s.setName('volume').setDescription('Default volume').addIntegerOption(o => o.setName('percent').setDescription('1–200').setRequired(true).setMinValue(1).setMaxValue(200))), async i => {
    const sub = i.options.getSubcommand();
    update(i.guild, s => { if (sub === 'stay') s.music.stay = i.options.getBoolean('on'); if (sub === 'djrole') s.music.djRole = i.options.getRole('role')?.id || null; if (sub === 'announce') s.music.announce = i.options.getBoolean('on'); if (sub === 'volume') s.music.volume = i.options.getInteger('percent'); });
    const m = settings(i.guild).music; ok(i, `stay 24/7: **${m.stay ? 'on' : 'off'}** · DJ role: ${m.djRole ? `<@&${m.djRole}>` : 'everyone'} · now-playing cards: **${m.announce ? 'on' : 'off'}** · default volume **${m.volume}%**\n-# tip: set your voice channel's bitrate to the max (Edit Channel → Bitrate) — bear sends at that bitrate.`);
  });

  B.button('mu', async (i, act) => {
    const p = get(i.guild); if (!p) return i.update({ components: [] }).catch(() => { });
    if (!isOwner(i.user.id) && !i.member.permissions.has(P.ManageChannels) && i.member.voice.channelId !== p.channel?.id) return fail(i, 'Join the voice channel to use the buttons.');
    if (act === 'pause') p.paused ? p.audio.unpause() : p.audio.pause();
    if (act === 'skip') await p.next();
    if (act === 'back') { if (p.position > 5 || p.index === 0) p.seekTo(0); else { p.index--; p.start(); } }
    if (act === 'stop') { p.destroy('stopped'); return i.update({ components: p.controls(true) }).catch(() => { }); }
    if (act === 'loop') p.loop = { off: 'queue', queue: 'track', track: 'off' }[p.loop];
    if (act === 'shuffle') { const rest = p.queue.splice(p.index + 1).sort(() => Math.random() - 0.5); p.queue.push(...rest); }
    if (act === 'back10') p.seekTo(p.position - 10);
    if (act === 'fwd10') p.seekTo(p.position + 10);
    if (act === 'voldown') p.setVolume(Math.max(10, p.volume - 10));
    if (act === 'volup') p.setVolume(Math.min(200, p.volume + 10));
    if (act === 'skip' && p.npMsg?.id !== i.message.id) return i.deferUpdate();
    const c = p.card(); await i.update({ embeds: [c.embed], components: p.controls(!p.current) }).catch(() => { });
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
    for (const f of await fsp.readdir(CACHE).catch(() => [])) { const full = path.join(CACHE, f); const st = await fsp.stat(full).catch(() => null); if (st && Date.now() - st.mtimeMs > 6 * 3600e3 && !inUse.has(full)) await fsp.unlink(full).catch(() => { }); }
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
export function musicStatus() { return [...players.values()].map(p => ({ guild: p.guild.id, guildName: p.guild.name, channel: p.channel?.name, playing: p.current ? { title: p.current.title, artist: p.current.artist, pos: Math.round(p.position), dur: Math.round(p.current.duration || 0), paused: p.paused } : null, queue: p.queue.length - p.index, volume: p.volume, loop: p.loop })); }
