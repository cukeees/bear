// Applications (staff forms with accept/deny buttons), anonymous confessions, feeds (new YouTube videos, Reddit posts, any RSS),
// and counter channels ("👥 members: 120").
import { SlashCommandBuilder as S, PermissionFlagsBits as P, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle } from 'discord.js';
import dns from 'node:dns';
import net from 'node:net';
import http from 'node:http';
import https from 'node:https';
import { B } from '../bear.js';
import { db, settings, update, J, DEFAULTS } from '../db.js';
import { embed, ok, fail, say, ts, cut, num, COLOR, isMod, chunk, giveable } from '../util.js';
import { check } from './automod.js';
import { sendModLog } from './logging.js';
import { log } from '../log.js';

/* ---------------- applications ---------------- */
const APP = { open: ['⏳ waiting', COLOR.pink], accepted: ['✅ accepted', COLOR.ok], denied: ['❌ denied', COLOR.bad] };
const appCard = (a, u, s) => embed(null, { title: `📝 ${cut(titleOf(s), 100)} #${a.id}`, color: APP[a.status][1], author: { name: u?.tag || a.user, iconURL: u?.displayAvatarURL?.() }, time: a.at,
  fields: [...J(a.answers, []).map(([q, t]) => ({ name: cut(q, 100) || '—', value: cut(t || '—', 900) })), { name: 'from', value: `<@${a.user}> (\`${a.user}\`)${u ? ` · account made ${ts(u.createdTimestamp)}` : ''}` }, { name: 'status', value: `${APP[a.status][0]}${a.by ? ` by <@${a.by}>` : ''}${a.note ? `\n> ${a.note}` : ''}` }] });
const appRow = a => new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`app:yes:${a.id}`).setLabel('accept').setStyle(ButtonStyle.Success).setDisabled(a.status !== 'open'), new ButtonBuilder().setCustomId(`app:no:${a.id}`).setLabel('deny').setStyle(ButtonStyle.Danger).setDisabled(a.status !== 'open'));
const titleOf = s => s.title || DEFAULTS.apply.title, asks = s => { const q = s.questions.map(x => x.trim()).filter(Boolean).slice(0, 5); return q.length ? q : DEFAULTS.apply.questions; };
export const postApply = (ch, text) => ch.send({ embeds: [embed(text || 'want to join the team? press the button and answer a few questions 🧸', { title: `📝 ${titleOf(settings(ch.guild).apply)}`, color: COLOR.pink })], components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('applyform').setLabel('apply').setEmoji('📝').setStyle(ButtonStyle.Primary))] });
async function form(i) {
  const s = settings(i.guild).apply; if (!s.open || !s.channel) return fail(i, 'Applications are closed right now.');
  const last = db.get('SELECT * FROM applications WHERE guild = ? AND user = ? ORDER BY id DESC', i.guild.id, i.user.id);
  if (last?.status === 'open') return fail(i, 'You already applied. The staff will answer you.');
  const next = last ? last.at + s.cooldownDays * 86400e3 : 0; if (next > Date.now()) return fail(i, `You can apply again ${ts(next)}.`);
  await i.showModal(new ModalBuilder().setCustomId('applyform').setTitle(cut(titleOf(s), 45)).addComponents(asks(s).map((q, n) => new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('q' + n).setLabel(cut(q, 45)).setPlaceholder(cut(q, 100)).setStyle(TextInputStyle.Paragraph).setMaxLength(900).setRequired(true)))));
}
export async function decide(guild, a, yes, by, note) {
  const s = settings(guild).apply;
  if (!db.run('UPDATE applications SET status = ?, by = ?, note = ? WHERE id = ? AND status = \'open\'', yes ? 'accepted' : 'denied', by, note || null, a.id).changes) return null; // someone else was faster
  a.status = yes ? 'accepted' : 'denied'; a.by = by; a.note = note || null;
  const u = await B.client.users.fetch(a.user).catch(() => null); let extra = '';
  if (yes && s.role) { const m = await guild.members.fetch(a.user).catch(() => null); if (!m) extra = ' They left the server, so I couldn\'t give the role.'; else await m.roles.add(s.role, 'application accepted').catch(() => { extra = ' I couldn\'t give the role: it\'s above mine.'; }); }
  if (u) await u.send({ embeds: [embed(`Your **${titleOf(s)}** in **${guild.name}** was **${a.status}**.${note ? `\n> ${note}` : ''}`, { color: APP[a.status][1] })] }).catch(() => { });
  const msg = await guild.channels.cache.get(a.channel)?.messages?.fetch(a.message).catch(() => null);
  if (msg) await msg.edit({ embeds: [appCard(a, u, s)], components: [appRow(a)] }).catch(() => { });
  return extra;
}

/* ---------------- feeds ---------------- */
const local = new net.BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]]) local.addSubnet(a, n, 'ipv4');
for (const [a, n] of [['::', 96], ['::ffff:0:0', 96], ['64:ff9b::', 32], ['2002::', 16], ['2001::', 32], ['fc00::', 7], ['fe80::', 9], ['ff00::', 8]]) local.addSubnet(a, n, 'ipv6');
const priv = ip => local.check(ip, net.isIPv6(ip) ? 'ipv6' : 'ipv4');
// Only public websites: a feed address must never reach into the network bear runs in. The check happens on the address that is
// really used for the connection, so a name that changes its address in between doesn't help.
const lookup = (host, o, cb) => dns.lookup(host, { ...o, all: true }, (e, l) => e ? cb(e) : !l.length || l.some(x => priv(x.address)) ? cb(new Error('that address isn\'t public')) : o.all ? cb(null, l) : cb(null, l[0].address, l[0].family));
export async function publicFetch(url, hops = 0, max = 3e6) {
  const u = new URL(url); if (!/^https?:$/.test(u.protocol) || u.port && !['80', '443'].includes(u.port) || u.username) throw new Error('that isn\'t a normal web address');
  const host = u.hostname.replace(/^\[|\]$/g, ''); if (net.isIP(host) && priv(host)) throw new Error('that address isn\'t public');
  const r = await new Promise((yes, no) => {
    const q = (u.protocol === 'https:' ? https : http).get(u, { lookup, agent: false, signal: AbortSignal.timeout(15e3), headers: { 'user-agent': 'bear-bot/1.1 (+https://bear.cukees.com)', accept: 'application/rss+xml, application/atom+xml, text/xml, text/html;q=0.8, */*;q=0.5', cookie: 'CONSENT=YES+' } }, a => {
      const go = a.headers.location; if (a.statusCode >= 300 && a.statusCode < 400 && go) { a.destroy(); return yes({ go }); } if (a.statusCode !== 200) { a.destroy(); return no(new Error(`the website answered ${a.statusCode}`)); }
      const parts = []; let n = 0, end = () => yes({ text: Buffer.concat(parts).toString('utf8') }); a.on('data', c => { parts.push(c); if ((n += c.length) > max) { end(); a.destroy(); } }); a.on('end', end); a.on('error', no);
    }); q.on('error', no);
  });
  if (r.go) { if (hops > 3) throw new Error('too many redirects'); return publicFetch(new URL(r.go, u).href, hops + 1, max); } return r.text;
}
// A feed is somebody else's text, so it's read with plain searches from left to right: nothing in it can make this slow.
const noTags = s => { let out = '', p = 0; for (;;) { const a = s.indexOf('<', p); if (a < 0) return out + s.slice(p); const z = s.indexOf('>', a); if (z < 0) return out + s.slice(p); out += s.slice(p, a); p = z + 1; } };
const unxml = s => { s = String(s || '').slice(0, 5000); for (let a; (a = s.indexOf('<![CDATA[')) >= 0;) { const z = s.indexOf(']]>', a); s = s.slice(0, a) + (z < 0 ? s.slice(a + 9) : s.slice(a + 9, z) + s.slice(z + 3)); } return noTags(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, '\'').replace(/&#(\d{1,7});/g, (m, n) => { try { return String.fromCodePoint(+n); } catch { return ''; } }).replace(/&amp;/g, '&').trim(); };
function* blocks(x, low, name, from = 0) { // <name …>inside</name>
  for (let p = from; ;) { const a = low.indexOf('<' + name, p); if (a < 0) return; p = a + 1; if (!/[\s>/]/.test(low[a + name.length + 1] || '')) continue; const o = low.indexOf('>', a); if (o < 0) return; if (low[o - 1] === '/') { yield { head: x.slice(a, o), body: '', at: a }; p = o; continue; } const z = low.indexOf(`</${name}>`, o); if (z < 0) return; yield { head: x.slice(a, o), body: x.slice(o + 1, z), at: a }; p = z; }
}
const heads = (x, low, name) => { const out = []; for (let p = 0; out.length < 200;) { const a = low.indexOf('<' + name, p); if (a < 0) break; const z = low.indexOf('>', a); if (z < 0) break; out.push(x.slice(a, Math.min(z, a + 2000))); p = z; } return out; };
export function parseFeed(x) {
  x = x.slice(0, 1e6); const low = x.replace(/[A-Z]/g, c => c.toLowerCase()), tag = (s, l, t) => { for (const b of blocks(s, l, t)) return unxml(b.body); return ''; }, items = []; let first = x.length;
  for (const name of ['item', 'entry']) { for (const { body: b, at } of blocks(x, low, name)) {
    first = Math.min(first, at); if (items.length >= 30) break; const s = b.slice(0, 60000), l = s.toLowerCase(), href = heads(s, l, 'link').filter(a => !/rel=["'](?!alternate)/i.test(a)).map(a => a.match(/href=["']([^"']+)["']/i)?.[1]).find(Boolean), link = unxml(href || tag(s, l, 'link'));
    items.push({ id: tag(s, l, 'guid') || tag(s, l, 'id') || link, title: tag(s, l, 'title'), link });
  } if (items.length) break; }
  return { name: tag(x.slice(0, first), low.slice(0, first), 'title') || 'feed', items: items.filter(i => i.id && /^https?:\/\//i.test(i.link)) };
}
// a YouTube channel, a subreddit or any page → the address of its feed
export async function feedUrl(raw) {
  let v = raw.trim(); const sub = v.match(/^(?:https?:\/\/(?:www\.|old\.)?reddit\.com)?\/?r\/(\w{2,30})\/?$/i); if (sub) return `https://www.reddit.com/r/${sub[1]}/new/.rss`;
  if (/^@[\w.-]+$/.test(v)) v = 'https://www.youtube.com/' + v; if (!/^https?:\/\//i.test(v)) v = 'https://' + v;
  const u = new URL(v);
  if (/(^|\.)youtube\.com$/.test(u.hostname) && !u.pathname.startsWith('/feeds/')) {
    const id = u.pathname.match(/\/channel\/(UC[\w-]{22})/)?.[1] || (await publicFetch(v)).match(/(?:channel_id=|"externalId":"|itemprop="identifier" content=")(UC[\w-]{22})/)?.[1];
    if (!id) throw new Error('I couldn\'t find that YouTube channel'); return `https://www.youtube.com/feeds/videos.xml?channel_id=${id}`;
  }
  return v;
}
export async function addFeed(guild, channel, raw, text) {
  if (db.get('SELECT COUNT(*) AS n FROM feeds WHERE guild = ?', guild.id).n >= 25) throw new Error('a server can have 25 feeds');
  let url = await feedUrl(raw), page = await publicFetch(url), f = parseFeed(page);
  if (!f.items.length) { // a normal page: many name their feed in the head
    const l = heads(page, page.replace(/[A-Z]/g, c => c.toLowerCase()), 'link').find(t => /application\/(rss|atom)\+xml/i.test(t))?.match(/href=["']([^"']+)["']/i)?.[1];
    if (l) { url = new URL(unxml(l), url).href; f = parseFeed(await publicFetch(url)); }
  }
  if (!f.items.length) throw new Error('I found no feed there. Give a YouTube channel, r/subreddit or an RSS address');
  const r = db.run('INSERT INTO feeds (guild, channel, url, name, text, seen, at) VALUES (?, ?, ?, ?, ?, ?, ?)', guild.id, channel, url, cut(f.name, 100), text || null, JSON.stringify(f.items.map(i => i.id)), Date.now());
  return { id: Number(r.lastInsertRowid), name: f.name, latest: f.items[0] };
}
export async function checkFeed(row, force) {
  const ch = B.client.channels.cache.get(row.channel); if (!ch?.isTextBased()) return 0;
  let f; try { f = parseFeed(await publicFetch(row.url, 0, 1e6)); } catch (e) { db.run('UPDATE feeds SET errors = errors + 1 WHERE id = ?', row.id); if (row.errors === 20) log.warn(`[feed] ${row.name}: ${e.message}`); return 0; }
  const seen = J(row.seen, []), fresh = (force ? f.items.slice(0, 1) : f.items.filter(i => !seen.includes(i.id)).slice(0, 3)).reverse();
  if (!force) db.run('UPDATE feeds SET seen = ?, errors = 0, at = ? WHERE id = ?', JSON.stringify([...new Set([...f.items.map(i => i.id), ...seen])].slice(0, 120)), Date.now(), row.id);
  for (const it of fresh) await ch.send({ content: cut((row.text || '**{name}**: {title}\n{link}').replace(/\{(name|title|link)\}/g, (m, k) => k === 'link' ? it.link : k === 'title' ? it.title : row.name), 2000), allowedMentions: { roles: [...new Set([...(row.text || '').matchAll(/<@&(\d+)>/g)].map(m => m[1]))].slice(0, 5) } }).catch(() => { });
  return fresh.length;
}

/* ---------------- counter channels ---------------- */
function count(g, text) {
  const m = g.members.cache, v = { members: g.memberCount, boosts: g.premiumSubscriptionCount || 0, roles: g.roles.cache.size - 1, channels: g.channels.cache.filter(c => !c.isThread?.() && c.type !== ChannelType.GuildCategory).size, voice: g.voiceStates.cache.filter(s => s.channelId && !s.member?.user.bot).size, bots: m.filter(x => x.user.bot).size };
  v.people = v.members - v.bots; return cut(text.replace(/\{(\w+)\}/g, (a, k) => k in v ? num(v[k]) : a), 100);
}
export async function addCounter(guild, text) {
  if (settings(guild).counters.length >= 6) throw new Error('a server can have 6 counters');
  if (!/\{(members|people|bots|boosts|roles|channels|voice)\}/.test(text)) throw new Error('write what to count: {members} {people} {bots} {boosts} {roles} {channels} or {voice}');
  const ch = await guild.channels.create({ name: count(guild, text), type: ChannelType.GuildVoice, position: 0, permissionOverwrites: [{ id: guild.roles.everyone.id, deny: [P.Connect] }, { id: guild.members.me.id, allow: [P.Connect, P.ManageChannels, P.ViewChannel] }] });
  update(guild, s => { s.counters.push({ channel: ch.id, text }); }); return ch;
}
export async function dropCounters(guild, only) {
  const gone = settings(guild).counters.filter(c => !only || c.channel === only); update(guild, s => { s.counters = s.counters.filter(c => !gone.includes(c)); });
  for (const c of gone) await guild.channels.cache.get(c.channel)?.delete('counter removed').catch(() => { }); return gone.length;
}

export function register() {
  B.slash(new S().setName('apply').setDescription('Apply for the team')
    .addSubcommand(s => s.setName('now').setDescription('Fill in the application'))
    .addSubcommand(s => s.setName('setup').setDescription('Open applications (staff)').addChannelOption(o => o.setName('channel').setDescription('Where the staff reads them').setRequired(true).addChannelTypes(ChannelType.GuildText))
      .addRoleOption(o => o.setName('role').setDescription('Role people get when accepted')).addStringOption(o => o.setName('title').setDescription('e.g. moderator application').setMaxLength(45)))
    .addSubcommand(s => s.setName('questions').setDescription('The questions, up to 5 (staff)').addStringOption(o => o.setName('list').setDescription('Separated by |').setRequired(true).setMaxLength(1000)))
    .addSubcommand(s => s.setName('panel').setDescription('Post an "apply" button here (staff)').addStringOption(o => o.setName('text').setDescription('Text above the button').setMaxLength(1500)))
    .addSubcommand(s => s.setName('close').setDescription('Stop taking applications (staff)')), async i => {
    const sub = i.options.getSubcommand(); if (sub === 'now') return form(i);
    if (!isMod(i.member, P.ManageGuild)) return fail(i, 'Staff only.');
    if (sub === 'close') { update(i.guild, s => { s.apply.open = false; }); return ok(i, 'Applications are closed.'); }
    if (sub === 'questions') { const q = i.options.getString('list').split('|').map(x => x.trim()).filter(Boolean).slice(0, 5); if (!q.length) return fail(i, 'Give at least one question.'); update(i.guild, s => { s.apply.questions = q; }); return ok(i, q.map((x, n) => `${n + 1}. ${x}`).join('\n')); }
    if (sub === 'panel') { if (!settings(i.guild).apply.open) return fail(i, 'Use `/apply setup` first.'); await postApply(i.channel, i.options.getString('text')); return ok(i, 'Posted.', { ephemeral: true }); }
    const r = i.options.getRole('role'); const no = r && giveable(i.member, r); if (no) return fail(i, `${no}.`);
    update(i.guild, s => { s.apply.open = true; s.apply.channel = i.options.getChannel('channel').id; s.apply.role = r?.id || null; const t = i.options.getString('title'); if (t) s.apply.title = t; });
    ok(i, `Applications go to ${i.options.getChannel('channel')}${r ? `, accepted people get ${r}` : ''}. Next: \`/apply questions\` and \`/apply panel\`.`);
  });
  B.button('applyform', form);
  B.modal('applyform', async i => {
    const s = settings(i.guild).apply, ch = i.guild.channels.cache.get(s.channel); if (!s.open || !ch) return fail(i, 'Applications are closed right now.');
    if (db.get('SELECT 1 AS x FROM applications WHERE guild = ? AND user = ? AND status = \'open\'', i.guild.id, i.user.id)) return fail(i, 'You already applied.');
    const answers = asks(s).map((q, n) => { try { return [q, i.fields.getTextInputValue('q' + n)]; } catch { return [q, '']; } });
    const r = db.run('INSERT INTO applications (guild, user, answers, channel, at) VALUES (?, ?, ?, ?, ?)', i.guild.id, i.user.id, JSON.stringify(answers), ch.id, Date.now());
    const a = db.get('SELECT * FROM applications WHERE id = ?', r.lastInsertRowid), m = await ch.send({ embeds: [appCard(a, i.user, s)], components: [appRow(a)] }).catch(() => null);
    if (!m) { db.run('DELETE FROM applications WHERE id = ?', a.id); return fail(i, 'I couldn\'t send it to the staff channel. Please tell the staff.'); }
    db.run('UPDATE applications SET message = ? WHERE id = ?', m.id, a.id); ok(i, 'Sent! You get a DM when the staff has decided 🧸', { ephemeral: true });
  });
  B.button('app', async (i, act, id) => {
    if (!isMod(i.member, P.ManageGuild)) return fail(i, 'Staff only.');
    const a = db.get('SELECT * FROM applications WHERE id = ? AND guild = ?', +id, i.guild.id); if (!a || a.status !== 'open') return fail(i, 'This one is already decided.');
    await i.showModal(new ModalBuilder().setCustomId(`appdo:${act}:${id}`).setTitle(act === 'yes' ? 'accept' : 'deny').addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('note').setLabel('message to them (optional)').setStyle(TextInputStyle.Paragraph).setMaxLength(500).setRequired(false))));
  });
  B.modal('appdo', async (i, act, id) => {
    if (!isMod(i.member, P.ManageGuild)) return fail(i, 'Staff only.');
    const a = db.get('SELECT * FROM applications WHERE id = ? AND guild = ?', +id, i.guild.id); if (!a || a.status !== 'open') return fail(i, 'This one is already decided.');
    await i.deferReply({ flags: 64 }); const extra = await decide(i.guild, a, act === 'yes', i.user.id, i.fields.getTextInputValue('note').trim()); if (extra === null) return fail(i, 'This one is already decided.'); ok(i, `Application #${a.id} ${a.status}.${extra}`);
  });

  B.slash(new S().setName('confess').setDescription('Post something without your name')
    .addSubcommand(s => s.setName('send').setDescription('Members don\'t see who wrote it. The staff can.').addStringOption(o => o.setName('text').setDescription('Your confession').setRequired(true).setMaxLength(1500)))
    .addSubcommand(s => s.setName('setup').setDescription('Where confessions go, empty = off (staff)').addChannelOption(o => o.setName('channel').setDescription('Channel').addChannelTypes(ChannelType.GuildText)))
    .addSubcommand(s => s.setName('who').setDescription('Who wrote a confession, if it breaks the rules (staff)').addIntegerOption(o => o.setName('number').setDescription('Confession number').setRequired(true))), async i => {
    const sub = i.options.getSubcommand();
    if (sub !== 'send' && !isMod(i.member, sub === 'setup' ? P.ManageGuild : P.ModerateMembers)) return fail(i, 'Staff only.');
    if (sub === 'setup') { const c = i.options.getChannel('channel'); update(i.guild, s => { s.confess.channel = c?.id || null; }); return ok(i, c ? `Confessions go to ${c}. Staff can look up the writer with \`/confess who\`.` : 'Confessions are off.'); }
    if (sub === 'who') {
      const c = db.get('SELECT * FROM confessions WHERE guild = ? AND num = ?', i.guild.id, i.options.getInteger('number')); if (!c) return fail(i, 'No such confession.');
      sendModLog(i.guild, embed(`👁️ ${i.user} looked up who wrote confession #${c.num}`, { color: COLOR.warn, time: true })); // so it isn't done out of curiosity
      return say(i, `Confession #${c.num} was written by <@${c.user}> (\`${c.user}\`) ${ts(c.at)}. This lookup is in the log.`, { ephemeral: true });
    }
    const s = settings(i.guild), ch = i.guild.channels.cache.get(s.confess.channel); if (!ch?.isTextBased()) return fail(i, 'Confessions aren\'t set up here (staff: `/confess setup`).');
    if (i.member.isCommunicationDisabled?.()) return fail(i, 'You\'re timed out.');
    const text = i.options.getString('text').replace(/\\n/g, '\n'), last = db.get('SELECT MAX(num) AS n, MAX(CASE WHEN user = ? THEN at END) AS mine FROM confessions WHERE guild = ?', i.user.id, i.guild.id);
    if (Date.now() - (last.mine || 0) < 60e3) return fail(i, 'Wait a minute before the next one.');
    const bad = s.automod.enabled && check({ content: text, guild: i.guild, author: i.user, member: i.member, mentions: { users: new Map(), roles: new Map() } }, s); if (bad) return fail(i, `Not posted: ${bad}.`);
    const n = (last.n || 0) + 1; db.run('INSERT INTO confessions (guild, num, user, message, at) VALUES (?, ?, ?, ?, ?)', i.guild.id, n, i.user.id, null, Date.now()); // saved first, so two at once never share a number
    const m = await ch.send({ embeds: [embed(text, { title: `💭 confession #${n}`, footer: 'send yours with /confess send' })], allowedMentions: { parse: [] } }).catch(() => null);
    if (!m) { db.run('DELETE FROM confessions WHERE guild = ? AND num = ?', i.guild.id, n); return fail(i, 'I can\'t write in the confession channel. Please tell the staff.'); }
    db.run('UPDATE confessions SET message = ? WHERE guild = ? AND num = ?', m.id, i.guild.id, n); ok(i, `Posted as #${n} without your name. The staff could look it up if it breaks the rules.`, { ephemeral: true });
  });

  B.slash(new S().setName('feed').setDescription('Post new YouTube videos, Reddit posts or any RSS feed').setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand(s => s.setName('add').setDescription('Follow something').addStringOption(o => o.setName('source').setDescription('YouTube @name or link, r/subreddit, or an RSS address').setRequired(true).setMaxLength(300)).addChannelOption(o => o.setName('channel').setDescription('Where').setRequired(true).addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
      .addStringOption(o => o.setName('text').setDescription('Your text with {name} {title} {link}').setMaxLength(1000)))
    .addSubcommand(s => s.setName('list').setDescription('What bear follows'))
    .addSubcommand(s => s.setName('test').setDescription('Post the latest one now').addIntegerOption(o => o.setName('id').setDescription('Id from the list').setRequired(true)))
    .addSubcommand(s => s.setName('remove').setDescription('Stop following').addIntegerOption(o => o.setName('id').setDescription('Id from the list').setRequired(true))), async i => {
    const sub = i.options.getSubcommand(), id = i.options.getInteger('id');
    if (sub === 'list') return say(i, db.all('SELECT * FROM feeds WHERE guild = ?', i.guild.id).map(f => `\`${f.id}\` **${cut(f.name, 60)}** → <#${f.channel}>${f.errors > 5 ? ' ⚠️ not answering' : ''}`).join('\n') || 'Nothing yet.', { ephemeral: true });
    if (sub === 'remove') { const r = db.run('DELETE FROM feeds WHERE guild = ? AND id = ?', i.guild.id, id); return r.changes ? ok(i, 'Removed.') : fail(i, 'Not found.'); }
    await i.deferReply({ flags: 64 });
    if (sub === 'test') { const f = db.get('SELECT * FROM feeds WHERE guild = ? AND id = ?', i.guild.id, id); if (!f) return fail(i, 'Not found.'); return await checkFeed(f, true) ? ok(i, 'Posted the latest one.') : fail(i, 'The feed didn\'t answer.'); }
    if (/<@&\d+>/.test(i.options.getString('text') || '') && !i.member.permissions.has(P.MentionEveryone)) return fail(i, 'You need the Mention Everyone permission to ping a role.');
    try { const f = await addFeed(i.guild, i.options.getChannel('channel').id, i.options.getString('source'), i.options.getString('text')); ok(i, `Following **${cut(f.name, 80)}**. New ones go to ${i.options.getChannel('channel')} within 10 minutes.\nLatest: ${cut(f.latest.title, 100)}`); } catch (e) { fail(i, `${e.message}.`); }
  });
  B.every(10 * 60e3, async () => { for (const part of chunk(db.all('SELECT * FROM feeds'), 5)) await Promise.all(part.map(f => checkFeed(f).catch(e => log.warn(`[feed] ${f.name}: ${e.message}`)))); }, 'feeds');
  // Discord lets a bot rename a channel only twice in 10 minutes
  B.every(10 * 60e3, async () => {
    for (const g of B.client.guilds.cache.values()) {
      const list = settings(g).counters; if (!list.length) continue;
      if (list.some(c => /\{(bots|people)\}/.test(c.text)) && g.members.cache.size < g.memberCount) await g.members.fetch().catch(() => { });
      for (const c of list) { const ch = g.channels.cache.get(c.channel), name = count(g, c.text); if (ch && ch.name !== name) await ch.setName(name, 'counter').catch(() => { }); }
    }
  }, 'counters');
}
