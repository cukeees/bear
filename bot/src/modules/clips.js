// Someone posts a TikTok, X, Instagram, YouTube… link: bear puts the video itself into the chat, says who sent it, and
// removes the link. Whatever doesn't work (too long, private, only photos) stays exactly as it was.
import { SlashCommandBuilder as S, PermissionFlagsBits as P, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } from 'discord.js';
import fs from 'node:fs';
import path from 'node:path';
import { B } from '../bear.js';
import { settings, update } from '../db.js';
import { ok, fail, cut } from '../util.js';
import { clip, clipSite, drop, tool } from '../media.js';
import { icon } from '../icons.js';
import { log } from '../log.js';

const MB = 1048576, recent = new Map();
const LINK = /https?:\/\/[^\s<>|]+/gi;
export const uploadLimit = g => ({ 2: 50, 3: 100 }[g.premiumTier] || 20) * MB;
export function linksIn(text) {
  const out = []; for (const m of String(text || '').matchAll(LINK)) {
    if (text[m.index - 1] === '<' && text[m.index + m[0].length] === '>') continue; // <link> means: no preview please
    const url = m[0].replace(/[),.!?'"*_]+$/, ''), site = clipSite(url); if (site && !out.some(x => x.url === url)) out.push({ url, site, spoiler: text.slice(0, m.index).split('||').length % 2 === 0 });
  } return out;
}
export function restOf(text, list) { let t = text; for (const l of list) t = t.split(l.url).join(''); return t.replace(/\|\|\s*\|\|/g, '').replace(/[ \t]{2,}/g, ' ').trim(); }

export const work = { clip }; // the tests put a pretend download here
export async function handle(msg) {
  if (!msg.guild || msg.author.bot || msg.system || msg.webhookId || msg.bearRemoved) return false;
  const c = settings(msg.guild).clips; if (!c.enabled || c.ignoreChannels.includes(msg.channelId) || c.ignoreChannels.includes(msg.channel.parentId)) return false;
  if (settings(msg.guild).counting.channel === msg.channelId || settings(msg.guild).auto.songs === msg.channelId) return false; // song of the week: links stay, people vote on them
  const list = linksIn(msg.content); if (!list.length || list.length > 3) return false;
  const me = msg.guild.members.me, may = msg.channel.permissionsFor(me); if (!may?.has(P.SendMessages) || !may.has(P.AttachFiles)) return false;
  const key = msg.guild.id + ':' + msg.author.id, times = (recent.get(key) || []).filter(t => Date.now() - t < 60e3); if (times.length >= 5) return false; recent.set(key, [...times, Date.now()]);
  const typing = () => msg.channel.sendTyping?.()?.catch?.(() => { }); typing(); const beat = setInterval(typing, 8000), got = [];
  try {
    const limit = Math.floor(uploadLimit(msg.guild) * .97 / list.length);
    for (const l of list) got.push({ ...l, ...await work.clip(l.url, { limit, maxSeconds: l.site === 'YouTube' ? 180 : 300, adult: !!msg.channel.nsfw }) });
    const now = await msg.channel.messages.fetch({ message: msg.id, force: true }).catch(() => null); if (!now || msg.bearRemoved || now.content !== msg.content) return false; // deleted or edited in the meantime
    const keep = msg.attachments.size > 0 || msg.stickers?.size > 0 || !may.has(P.ManageMessages), text = keep ? '' : restOf(msg.content, list);
    const from = got.map(g => { const by = String(g.by || '').replace(/[^\p{L}\p{N}._ -]/gu, '').replace(/^@/, '').trim(); return `[${by && !/^\d+$/.test(by) ? `${cut(by, 30)} on ${g.site}` : g.site}](<${g.url.replace(/[()<>]/g, encodeURIComponent)}>)`; }).join(' · ');
    const files = got.map((g, k) => new AttachmentBuilder(fs.readFileSync(g.file), { name: `${g.spoiler ? 'SPOILER_' : ''}${g.site.toLowerCase()}${got.length > 1 ? '-' + (k + 1) : ''}${path.extname(g.file) || '.mp4'}` }));
    const reply = keep ? msg.id : msg.reference?.messageId;
    await msg.channel.send({ content: cut(text, 1500) + `${text ? '\n' : ''}-# sent by ${msg.author} · ${from}`, files, allowedMentions: { parse: [], repliedUser: false }, ...(reply ? { reply: { messageReference: reply, failIfNotExists: false } } : {}),
      components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('clip:' + msg.author.id).setEmoji(icon('trash')).setStyle(ButtonStyle.Secondary))] });
    if (keep) await msg.suppressEmbeds?.(true).catch(() => { }); else { msg.bearRemoved = true; B.quiet.add(msg.id); await msg.delete().catch(() => { }); }
    return true;
  } catch (e) { log.info(`[links] left alone: ${list.map(l => l.site).join(', ')} in ${msg.guild.name}: ${e.message}`); return false; }
  finally { clearInterval(beat); for (const g of got) drop(g.dir); }
}

export function register() {
  B.on('messageCreate', msg => handle(msg));
  B.button('clip', async (i, owner) => {
    if (i.user.id !== owner && !i.member.permissions.has(P.ManageMessages)) return fail(i, 'Only the person who sent it (or a moderator) can remove it.');
    await i.deferUpdate(); await i.message.delete().catch(() => { });
  });
  B.slash(new S().setName('clips').setDescription('Links to TikTok, X, Instagram, YouTube…: bear posts the video itself').setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand(s => s.setName('on').setDescription('Turn it on'))
    .addSubcommand(s => s.setName('off').setDescription('Turn it off'))
    .addSubcommand(s => s.setName('channel').setDescription('Leave links alone in one channel (use it again to undo)').addChannelOption(o => o.setName('channel').setDescription('Channel or category').setRequired(true))), async i => {
    const sub = i.options.getSubcommand();
    if (sub === 'channel') { const c = i.options.getChannel('channel'); const s = update(i.guild, s => { const l = s.clips.ignoreChannels; s.clips.ignoreChannels = l.includes(c.id) ? l.filter(x => x !== c.id) : [...l, c.id]; }); return ok(i, s.clips.ignoreChannels.includes(c.id) ? `Links in ${c} stay as they are.` : `Links in ${c} become videos again.`); }
    update(i.guild, s => { s.clips.enabled = sub === 'on'; }); ok(i, sub === 'on' ? 'Video links now turn into videos.' : 'Links stay as they are.');
  });
  B.client.once?.('clientReady', () => { tool().catch(e => log.warn('[links]', e.message)); });
}
