// Videos and songs from links, with yt-dlp (https://github.com/yt-dlp/yt-dlp). bear downloads the official program from GitHub
// by itself, checks its sha256, and looks for a newer one every three days: sites change often, an old one stops working.
// No log-ins, cookies or detours: what a site doesn't show to everybody, bear can't get.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import ffmpegPath from 'ffmpeg-static';
import { config } from './config.js';
import { db } from './db.js';
import { log } from './log.js';
import { best, meant, songById } from './find.js';

export const FFMPEG = process.env.FFMPEG_PATH || ffmpegPath || 'ffmpeg';
const BIN = path.join(config.dataDir, 'bin'), WORK = path.join(config.dataDir, 'cache', 'media'), TMP = path.join(config.dataDir, 'tmp');
const REL = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/', MB = 1048576;

/* ---- links ---- */
const SITES = [
  ['TikTok', /(^|\.)tiktok\.com$/, u => /\/(video|t|v)\/|^\/@[^/]+\/(video|photo)\//.test(u.pathname) || /^(vm|vt)\./.test(u.hostname)],
  ['YouTube', /(^|\.)(youtube\.com|youtu\.be)$/, u => u.hostname.endsWith('youtu.be') ? u.pathname.length > 5 : /^\/(watch|shorts\/|live\/)/.test(u.pathname)],
  ['X', /(^|\.)(twitter\.com|x\.com)$/, u => /\/status\/\d+/.test(u.pathname)],
  ['Instagram', /(^|\.)instagram\.com$/, u => /\/(reels?|p|tv|share)\//.test(u.pathname)],
  ['Reddit', /(^|\.)(reddit\.com|redd\.it)$/, u => /\/(comments|s)\/|^\/[a-z0-9]{5,}$/i.test(u.pathname)],
  ['Twitch', /(^|\.)twitch\.tv$/, u => /^clips\./.test(u.hostname) || /\/clip\//.test(u.pathname)],
  ['Facebook', /(^|\.)(facebook\.com|fb\.watch)$/, u => /\/(reel|videos?|watch|share)/.test(u.pathname) || u.hostname.endsWith('fb.watch')],
  ['Streamable', /(^|\.)streamable\.com$/, u => u.pathname.length > 3],
];
export function clipSite(link) { let u; try { u = new URL(link); } catch { return null; } if (!/^https?:$/.test(u.protocol) || u.port || u.username) return null; const s = SITES.find(([, h, ok]) => h.test(u.hostname.toLowerCase()) && ok(u)); return s ? s[0] : null; }
export function songSite(link) {
  let u; try { u = new URL(link); } catch { return null; } if (!/^https?:$/.test(u.protocol) || u.port || u.username) return null; const h = u.hostname.toLowerCase();
  if (/(^|\.)(youtube\.com|youtu\.be)$/.test(h)) return 'YouTube';
  if (/(^|\.)soundcloud\.com$/.test(h)) return 'SoundCloud';
  if (/(^|\.)(spotify\.com|spotify\.link)$/.test(h)) return 'Spotify';
  return clipSite(link);
}

/* ---- the program ---- */
const exists = f => fsp.access(f).then(() => true, () => false);
function toolName() {
  if (process.platform === 'win32') return 'yt-dlp.exe'; if (process.platform === 'darwin') return 'yt-dlp_macos';
  const musl = !process.report?.getReport?.().header?.glibcVersionRuntime, arm = process.arch === 'arm64';
  return (musl ? 'yt-dlp_musllinux' : 'yt-dlp_linux') + (arm ? '_aarch64' : '');
}
let getting = null;
export function tool() { return getting ||= getTool().finally(() => { getting = null; }); }
async function getTool() {
  if (process.env.YTDLP_PATH) return process.env.YTDLP_PATH;
  const name = toolName(), file = path.join(BIN, name), have = await exists(file), st = db.kvGet('ytdlp', {});
  if (have && Date.now() - (st.at || 0) < 3 * 864e5) return file;
  try {
    const sums = await (await get(REL + 'SHA2-256SUMS', 20e3)).text(), want = sums.split('\n').map(l => l.trim().split(/\s+/)).find(x => x[1] === name)?.[0];
    if (!/^[0-9a-f]{64}$/.test(want || '')) throw new Error('no checksum for ' + name);
    if (!have || st.sha !== want) {
      await fsp.mkdir(BIN, { recursive: true }); const buf = Buffer.from(await (await get(REL + name, 180e3)).arrayBuffer());
      if (crypto.createHash('sha256').update(buf).digest('hex') !== want) throw new Error('the checksum is wrong');
      await fsp.writeFile(file + '.new', buf, { mode: 0o755 }); await fsp.rename(file + '.new', file); log.ok(`[links] yt-dlp ${have ? 'updated' : 'installed'}`);
    }
    db.kvSet('ytdlp', { at: Date.now(), sha: want });
  } catch (e) { if (!have) throw new Error('the download helper isn\'t there yet: ' + e.message); log.warn('[links] couldn\'t look for a newer yt-dlp:', e.message); db.kvSet('ytdlp', { ...st, at: Date.now() - 2.5 * 864e5 }); }
  return file;
}
async function get(url, ms, o = {}) { const r = await fetch(url, { signal: AbortSignal.timeout(ms), ...o }); if (!r.ok) throw new Error(`${new URL(url).hostname} answered ${r.status}`); return r; }

function run(cmd, args, ms, max = 40 * MB) {
  return new Promise((yes, no) => {
    // a small environment on purpose: the bot token has no business in another program
    const env = Object.fromEntries(['PATH', 'HOME', 'LANG', 'SystemRoot', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA'].filter(k => process.env[k]).map(k => [k, process.env[k]]));
    fs.mkdirSync(TMP, { recursive: true }); Object.assign(env, { TMPDIR: TMP, TMP, TEMP: TMP, PYTHONIOENCODING: 'utf-8' });
    const p = spawn(cmd, args, { env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32' }), out = []; let err = '', size = 0, why = null;
    const kill = w => { why = w; try { process.platform === 'win32' ? p.kill('SIGKILL') : process.kill(-p.pid, 'SIGKILL'); } catch { } };
    const t = setTimeout(() => kill('it took too long'), ms);
    p.stdout.on('data', d => { size += d.length; if (size > max) kill('too much data'); else out.push(d); }); p.stderr.on('data', d => { err = (err + d).slice(-6000); });
    p.on('error', e => { clearTimeout(t); no(new Error(e.code === 'EACCES' ? 'this host doesn\'t allow the download helper to run' : e.message)); });
    p.on('close', code => { clearTimeout(t); if (why) no(new Error(why)); else if (code) no(Object.assign(new Error(plain(err)), { full: err })); else yes({ out: Buffer.concat(out).toString('utf8'), err }); });
  });
}
function plain(e) {
  if (/not a bot|sign in to confirm/i.test(e)) return 'YouTube doesn\'t let this server load videos right now';
  if (/DRM/i.test(e)) return 'that one is copy-protected';
  if (/private|log ?in|cookies|authentication|age.?restrict/i.test(e)) return 'that post is private or needs a log-in';
  if (/not available|unavailable|removed|does not exist|404/i.test(e)) return 'that post isn\'t available (anymore)';
  return (e.match(/ERROR: (.*)/)?.[1] || e.trim().split('\n').at(-1) || 'it didn\'t work').replace(/;? ?please report.*$/i, '').slice(0, 180);
}

// two downloads at a time, ten may wait
let busy = 0; const line = [];
export async function queued(fn) {
  if (busy >= 2) { if (line.length >= 10) throw new Error('too many downloads at once, try again in a moment'); await new Promise(r => line.push(r)); } else busy++;
  try { return await fn(); } finally { const n = line.shift(); if (n) n(); else busy--; }
}

const base = () => ['--ignore-config', '--no-playlist', '--no-warnings', '--no-progress', '--socket-timeout', '15', '--retries', '2', '--cache-dir', path.join(config.dataDir, 'cache', 'yt-dlp'), '--js-runtimes', 'node:' + process.execPath, '--ffmpeg-location', FFMPEG];
export async function look(target) {
  const t = await tool(), { out } = await run(t, [...base(), '--playlist-items', '1', '-J', '--', target], 60e3); let j = JSON.parse(out);
  if (Array.isArray(j.entries)) j = j.entries.find(Boolean); if (!j) throw new Error('nothing found'); return j;
}
async function fetchInfo(info, args, ms) {
  const dir = path.join(WORK, crypto.randomUUID()); await fsp.mkdir(dir, { recursive: true });
  try {
    const f = path.join(dir, 'info.json'); await fsp.writeFile(f, JSON.stringify(info));
    await run(await tool(), [...base(), '--load-info-json', f, '-o', path.join(dir, 'media.%(ext)s'), ...args], ms); await fsp.unlink(f);
    const got = (await fsp.readdir(dir)).filter(x => x.startsWith('media.') && !/\.part$|\.ytdl$/.test(x)); if (!got.length) throw new Error('nothing came out');
    return { dir, file: path.join(dir, got[0]) };
  } catch (e) { await drop(dir); throw e; }
}
export const drop = dir => dir ? fsp.rm(dir, { recursive: true, force: true }).catch(() => { }) : null;

/* ---- videos for the chat ---- */
export async function probe(file) {
  const e = await new Promise(r => { const p = spawn(FFMPEG, ['-hide_banner', '-nostdin', '-i', file], { windowsHide: true }); let s = ''; p.stderr.on('data', d => { s += d; }); p.on('close', () => r(s)); p.on('error', () => r('')); });
  const d = e.match(/Duration: (\d+):(\d+):([\d.]+)/), v = e.match(/Video: (\w+)[^\n]*?(yuv\w+)?[^\n]*?, (\d{2,5})x(\d{2,5})/); return { duration: d ? +d[1] * 3600 + +d[2] * 60 + +d[3] : 0, video: v?.[1] || null, pix: /yuv420p\b/.test(e), w: +v?.[3] || 0, h: +v?.[4] || 0, audio: /Audio: /.test(e), codec: e.match(/Audio: (\w+)/)?.[1] || '', kbps: +(e.match(/Audio: [^\n]*?(\d+) kb\/s/)?.[1] || e.match(/bitrate: (\d+) kb\/s/)?.[1] || 0), rate: +(e.match(/Audio: [^\n]*?(\d+) Hz/)?.[1] || 0), mp4: /Input #0, mov,mp4/.test(e) };
}
// H.264 in an mp4 that fits: Discord plays that everywhere, also on iPhones
export async function fit(file, limit) {
  const p = await probe(file), size = (await fsp.stat(file)).size; if (!p.video) throw new Error('there is no video in it');
  if (p.mp4 && p.video === 'h264' && p.pix && size <= limit) return file;
  const sec = Math.max(1, p.duration), out = path.join(path.dirname(file), 'fit.mp4');
  if (p.video === 'h264' && p.pix && size <= limit * .97) { await run(FFMPEG, ['-v', 'error', '-nostdin', '-y', '-i', file, '-map', '0:v:0', '-map', '0:a:0?', '-c:v', 'copy', '-c:a', 'aac', '-movflags', '+faststart', out], 120e3); if ((await fsp.stat(out)).size <= limit) return out; }
  for (const part of [.9, .72]) {
    const audio = p.audio ? 96e3 : 0, rate = Math.min(4e6, Math.floor(limit * 8 * part / sec - audio)); if (rate < 220e3) throw new Error('the video is too long to fit');
    const side = rate > 1.6e6 ? 1280 : rate > 7e5 ? 960 : 720;
    await run(FFMPEG, ['-v', 'error', '-nostdin', '-y', '-i', file, '-map', '0:v:0', '-map', '0:a:0?', '-vf', `scale='if(gte(iw,ih),min(${side},iw),-2)':'if(gte(iw,ih),-2,min(${side},ih))',scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p`, '-c:v', 'libx264', '-preset', 'veryfast', '-threads', '2', '-b:v', String(rate), '-maxrate', String(Math.floor(rate * 1.3)), '-bufsize', String(rate * 2), '-c:a', 'aac', '-b:a', '96k', '-ac', '2', '-movflags', '+faststart', out], 240e3);
    if ((await fsp.stat(out)).size <= limit) return out;
  }
  throw new Error('the video is too big');
}
export async function clip(link, { limit, maxSeconds = 300, adult = false }) {
  return queued(async () => {
    const info = await look(link);
    if (info.is_live || info.live_status === 'is_live') throw new Error('that is a livestream');
    if (info.age_limit >= 18 && !adult) throw new Error('that is for adults, and this channel isn\'t');
    if ((info.duration || 0) > maxSeconds) throw new Error('the video is too long');
    if (!(info.formats || [info]).some(f => f.vcodec !== 'none' && (f.vcodec || f.height || f.ext === 'mp4'))) throw new Error('there is no video in it');
    const got = await fetchInfo(info, ['-f', 'bv*+ba/b', '-S', 'res:720,vcodec:h264,acodec:aac,ext:mp4:m4a', '--merge-output-format', 'mp4', '--max-filesize', '200M'], 150e3);
    try { return { dir: got.dir, file: await fit(got.file, limit), by: info.uploader_id || info.uploader || info.channel || '', title: info.title || '' }; } catch (e) { await drop(got.dir); throw e; }
  });
}

/* ---- songs for /play ---- */
const unhtml = s => String(s || '').replace(/&#(x?)([0-9a-f]+);/gi, (m, x, n) => { try { return String.fromCodePoint(parseInt(n, x ? 16 : 10)); } catch { return ''; } }).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
export function spotifyPage(html) { // the public preview of a song: its name and artist, no sound
  const og = k => unhtml(html.match(new RegExp(`<meta[^>]+property="og:${k}"[^>]+content="([^"]*)"`))?.[1] || html.match(new RegExp(`<meta[^>]+content="([^"]*)"[^>]+property="og:${k}"`))?.[1]);
  const title = og('title'), artist = og('description').split(' · ')[0], cover = og('image'); return title ? { title, artist, cover: /^https:\/\//.test(cover) ? cover : null } : null;
}
async function spotify(link) {
  const r = await get(link, 15e3, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; bear-bot; +https://cukees.com)' } }), u = new URL(r.url);
  if (!/(^|\.)spotify\.com$/.test(u.hostname) || !/\/track\/[A-Za-z0-9]+/.test(u.pathname)) throw new Error('only single Spotify songs work, not albums or playlists');
  const s = spotifyPage(await r.text()); if (!s) throw new Error('Spotify didn\'t say which song that is'); return s;
}
// a list of songs behind a search, an artist's page or a playlist: names and lengths only, one quick request
export const list = async (target, n) => { const { out } = await run(await tool(), [...base().filter(x => x !== '--no-playlist'), '--flat-playlist', '--playlist-items', `1:${n}`, '-J', '--', target], 45e3); const j = JSON.parse(out); const page = String(j.uploader || j.channel || (/^soundcloud:user/i.test(j.extractor || '') ? j.title : '') || '').replace(/\s*\((?:All|Tracks|Popular Tracks)\)$/i, ''); return (j.entries || []).filter(e => e && (e.url || e.webpage_url)).map(e => ({ ...e, url: e.webpage_url || e.url, uploader: e.uploader || e.channel || page })); };
export const net = { list, look }; // the tests put pretend ones here
export async function search(words, want) { // (1.11) looks at eight and takes the right one; before, it was always the first
  let last;
  for (const s of ['ytsearch8:', 'scsearch8:']) {
    let l = []; try { l = best(await net.list(s + words, 8), words, want); } catch (e) { last = e; }
    for (const { e } of l.slice(0, 2)) try { const i = await net.look(e.url); if (usable(i)) return i; } catch (x) { last = x; if (/doesn't let this server/.test(x.message)) break; }
  }
  throw last || new Error('I couldn\'t find that song');
}
// (1.11) Which of the versions a site offers: the original language, then the most sound. Without the "abr" SoundCloud's 64 kbps Opus won
// against its 128 kbps mp3, because the program likes Opus more. "drc" are YouTube's copies with squashed loudness.
export const SOUND = ['-f', 'ba[format_id!*=drc]/ba/b', '-S', 'lang,quality,abr,acodec'];
const usable = i => !(i.formats?.length && i.formats.every(f => /preview/i.test(f.format_id || '')));
/** only the file of one address, best sound */
export const sound = link => queued(async () => { const i = await net.look(link); if (!usable(i) || i.is_live) throw new Error('no full song there'); return fetchInfo(i, [...SOUND, '--max-filesize', '60M'], 120e3); });
export async function song(q) {
  return queued(async () => {
    const site = /^https?:\/\//i.test(q) ? songSite(q) : null, sp = site === 'Spotify' ? await spotify(q) : null, dz = /^dz:\d+$/.test(q) ? await songById(q.slice(3)) : null; if (q.startsWith('dz:') && !dz) throw new Error('I couldn\'t look that song up, type its name instead');
    const want = site && !sp ? null : dz || await meant(sp ? `${sp.artist} ${sp.title}` : q), info = site && !sp ? await look(q) : await search(want ? `${want.artist} ${want.title}` : sp ? `${sp.artist} ${sp.title}`.trim() : q, want), sure = want && (!info.duration || !want.duration || Math.abs(info.duration - want.duration) < 25) ? want : null;
    if (!usable(info)) throw new Error('SoundCloud only gives a 30-second preview of that song');
    if (info.is_live || info.live_status === 'is_live') throw new Error('livestreams don\'t work');
    if ((info.duration || 0) > 2 * 3600) throw new Error('that is longer than two hours');
    const got = await fetchInfo(info, [...SOUND, '--max-filesize', config.maxUploadMB + 'M'], 180e3), p = await probe(got.file);
    if (!p.audio) { await drop(got.dir); throw new Error('there is no sound in it'); }
    return { dir: got.dir, file: got.file, title: sp?.title || sure?.title || info.track || info.title || 'song', artist: sp?.artist || sure?.artist || info.artist || String(info.uploader || info.channel || '').replace(/ - Topic$/, ''), album: sure?.album || info.album || '', codec: p.codec, quality: `${p.codec} ${p.kbps ? p.kbps + ' kbps' : ''} from ${info.extractor_key || 'the web'}`, duration: p.duration || info.duration || 0,
      coverUrl: sp?.cover || sure?.cover || (/^https:\/\//.test(info.thumbnail || '') ? info.thumbnail : null), url: info.webpage_url || null };
  });
}
/** Opus in steps of 20 ms is what Discord wants: such a file can go out untouched, without losing anything by converting it again */
export async function ready(file) {
  try { const { out } = await run(FFMPEG, ['-v', 'error', '-nostdin', '-i', file, '-map', '0:a:0', '-c:a', 'copy', '-t', '20', '-f', 'framecrc', 'pipe:1'], 15e3); const tb = out.match(/#tb 0: (\d+)\/(\d+)/), rows = out.split('\n').filter(l => /^0,/.test(l)); if (!tb || rows.length < 20 || !/#codec_id 0: opus/.test(out)) return false; return rows.slice(0, -1).every(l => Math.abs(+l.split(',')[3] * tb[1] / tb[2] - .02) < .0006); } catch { return false; }
}
/** the songs of a playlist (YouTube, SoundCloud) or of an artist's page: names now, the sound when it is their turn */
export const isList = q => { let u; try { u = new URL(q); } catch { return false; } const s = songSite(q); return s === 'YouTube' ? /^\/playlist$/.test(u.pathname) && !!u.searchParams.get('list') : s === 'SoundCloud' ? /^\/[^/]+\/sets\/[^/]+\/?$/.test(u.pathname) : false; };
export async function songList(link, most = 50) { const l = (await queued(() => net.list(link, most))).filter(e => songSite(e.url) && !/^\[(private|deleted) video\]$/i.test(e.title || '')); if (!l.length) throw new Error('that list is empty or private'); return l.map((e, k) => ({ q: e.url, title: e.title || `song ${k + 1}`, artist: String(e.uploader || '').replace(/ - Topic$/, ''), album: '', duration: e.duration || 0, coverUrl: null })); }
export async function tidy(inUse = new Set()) { for (const root of [WORK, TMP]) for (const d of await fsp.readdir(root).catch(() => [])) { const f = path.join(root, d), s = await fsp.stat(f).catch(() => null); if (s && Date.now() - s.mtimeMs > 6 * 3600e3 && ![...inUse].some(x => x && String(x).startsWith(f + path.sep))) await drop(f); } }
