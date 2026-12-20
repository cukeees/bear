// Everyday tools: help, ping, info cards, avatar, polls, AFK, snipe, embeds, say, calc, timestamps, weather, emojis, bookmarks.
import { SlashCommandBuilder as S, ContextMenuCommandBuilder as CM, ApplicationCommandType, PermissionFlagsBits as P, ChannelType, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, OAuth2Scopes } from 'discord.js';
import os from 'node:os';
import { B } from '../bear.js';
import { db, settings } from '../db.js';
import { embed, ok, fail, say, ts, cut, num, dur, COLOR, parseTime } from '../util.js';
import { config } from '../config.js';

const snipes = new Map(), edits = new Map();
const started = Date.now();
const CATS = {
  '🛡️ moderation': ['ban', 'unban', 'softban', 'massban', 'kick', 'timeout', 'untimeout', 'warn', 'warnings', 'unwarn', 'clearwarns', 'case', 'note', 'purge', 'slowmode', 'lock', 'unlock', 'lockdown', 'nick', 'decancer', 'role', 'automod', 'logs'],
  '👋 server setup': ['config', 'welcome', 'autorole', 'verify', 'rolepanel', 'ticket', 'levels', 'starboard', 'suggestions', 'tempvoice', 'counting', 'sticky', 'autoresponder', 'tag', 'schedule', 'birthday', 'channelrules'],
  '🎵 music': ['play', 'skip', 'pause', 'resume', 'stop', 'queue', 'nowplaying', 'volume', 'loop', 'shuffle', 'seek', 'remove', 'move', 'clearqueue', 'join', 'leave', 'music'],
  '☕ brew': ['brew', 'report', 'request'],
  '🍪 levels & economy': ['rank', 'leaderboard', 'balance', 'daily', 'work', 'beg', 'pay', 'bank', 'rob', 'gamble', 'shop'],
  '🎉 community': ['giveaway', 'poll', 'suggest', 'remind', 'afk', 'birthday', 'reports'],
  '🧰 tools': ['help', 'ping', 'about', 'info', 'emoji', 'snipe', 'editsnipe', 'embed', 'say', 'calc', 'timestamp', 'weather', 'invite', 'color', 'dashboard'],
  '🎲 fun': ['fun', 'hug', 'pat', 'cookie'],
};
function helpEmbed(cat) {
  const names = CATS[cat] || [], cmds = names.map(n => B.commands.get(n)).filter(Boolean);
  const lines = cmds.map(c => { const j = c.data.toJSON(), subs = (j.options || []).filter(o => o.type === 1).map(o => o.name); return `**/${j.name}**${subs.length ? ` \`${subs.join(' · ')}\`` : ''}\n${j.description}`; });
  return embed(lines.join('\n') || '—', { title: `🧸 ${cat}`, footer: `${B.commands.size} commands · ${countAll()} with subcommands` });
}
function countAll() { let n = 0; for (const c of B.commands.values()) { const subs = (c.data.toJSON().options || []).filter(o => [1, 2].includes(o.type)); n += subs.length ? subs.reduce((a, o) => a + (o.type === 2 ? (o.options || []).length : 1), 0) : 1; } return n + B.menus.size; }
const helpMenu = cur => new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('help').setPlaceholder('pick a category').addOptions(Object.keys(CATS).map(k => ({ label: k.replace(/^\S+\s/, ''), value: k, emoji: k.split(' ')[0], default: k === cur }))));

// a calculator that only understands numbers and math, nothing else
function calc(expr) {
  const e = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/\^/g, '**').replace(/,/g, '.').replace(/\s+/g, '');
  if (!/^[\d.+\-*/%()e]*$/i.test(e.replace(/\*\*/g, '*')) || /[a-df-z]/i.test(e) || !e) throw new Error('only numbers and + - * / % ^ ( )');
  const v = Function('"use strict";return (' + e + ')')();
  if (typeof v !== 'number' || !isFinite(v)) throw new Error('that doesn\'t give a number');
  return +v.toPrecision(12);
}

const INFO = new Set(['user', 'server', 'members', 'role', 'channel', 'avatar', 'banner', 'firstmessage']);
const infoSlash = (d, run, o) => B.slash(d, run, INFO.has(d.name) ? { group: 'info', groupDescription: 'Info about people, this server, roles, channels, avatars' } : o);

export function register() {
  B.on('messageDelete', m => { if (m.guild && !m.author?.bot && (m.content || m.attachments.size)) snipes.set(m.channelId, { content: m.content, author: m.author, at: Date.now(), file: m.attachments.first()?.proxyURL }); });
  B.on('messageUpdate', (a, b) => { if (b.guild && !b.author?.bot && a.content && a.content !== b.content) edits.set(b.channelId, { before: a.content, after: b.content, author: b.author, at: Date.now(), url: b.url }); });

  B.slash(new S().setName('help').setDescription('Everything bear can do').addStringOption(o => o.setName('command').setDescription('Details about one command').setAutocomplete(true)), async i => {
    const name = i.options.getString('command');
    if (name) {
      const c = B.commands.get(name.replace(/^\//, '')); if (!c) return fail(i, 'No such command.');
      const j = c.data.toJSON(), opts = (j.options || []).map(o => o.type === 1 ? `• **${o.name}**: ${o.description}${(o.options || []).length ? `\n  ${o.options.map(x => `\`${x.name}${x.required ? '' : '?'}\``).join(' ')}` : ''}` : `\`${o.name}${o.required ? '' : '?'}\`: ${o.description}`);
      return say(i, embed(`${j.description}\n\n${opts.join('\n') || 'no options'}`, { title: `/${j.name}` }), { ephemeral: true });
    }
    say(i, { embeds: [embed(`hi, i'm **bear** 🧸 one bot for everything.\n\n${Object.keys(CATS).map(k => `${k} · ${CATS[k].filter(n => B.commands.has(n)).length} commands`).join('\n')}\n\npick a category below, or use \`/help command:<name>\`.\n🖥️ dashboard: ${config.dashboardUrl} · ☕ support: ${config.supportInvite}`, { title: 'bear · help', thumb: i.client.user.displayAvatarURL(), footer: `${B.commands.size} commands · ${countAll()} with subcommands` })], components: [helpMenu()] });
  }, { auto: i => { const q = i.options.getFocused().toLowerCase(); return [...B.commands.keys()].filter(n => n.includes(q)).sort().slice(0, 25); } });
  B.select('help', async i => i.update({ embeds: [helpEmbed(i.values[0])], components: [helpMenu(i.values[0])] }));

  B.slash(new S().setName('ping').setDescription('Is bear awake?'), async i => {
    const t = Date.now(); await say(i, '🏓 …'); say(i, embed(`🏓 **${Date.now() - t} ms** round trip · gateway **${i.client.ws.ping} ms**`, { color: COLOR.ok }));
  });
  B.slash(new S().setName('about').setDescription('About bear'), async i => {
    const mem = process.memoryUsage().rss / 1048576, users = i.client.guilds.cache.reduce((a, g) => a + g.memberCount, 0);
    say(i, embed(`an all-in-one bot made for **cukees** 🧸\nmoderation, automod, logs, welcome, roles, tickets, levels, economy, giveaways, music (upload a song and it plays in VC) and Brew.`, {
      title: 'bear', thumb: i.client.user.displayAvatarURL(), fields: [
        { name: 'servers', value: num(i.client.guilds.cache.size), inline: true }, { name: 'members', value: num(users), inline: true }, { name: 'commands', value: `${countAll()}`, inline: true },
        { name: 'up for', value: dur(Date.now() - started), inline: true }, { name: 'memory', value: `${mem.toFixed(0)} MB`, inline: true }, { name: 'running on', value: `${os.platform()} · node ${process.versions.node}`, inline: true },
        { name: 'links', value: `[dashboard](${config.dashboardUrl}) · [support](${config.supportInvite}) · [cukees.com](https://cukees.com)` }],
    }));
  });
  B.slash(new S().setName('invite').setDescription('Add bear to another server'), async i => {
    const url = i.client.generateInvite({ scopes: [OAuth2Scopes.Bot, OAuth2Scopes.ApplicationsCommands], permissions: [P.Administrator] });
    say(i, { embeds: [embed('add bear to your server 🧸', { color: COLOR.pink })], components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setURL(url).setLabel('invite bear'))] }, { ephemeral: true });
  });
  infoSlash(new S().setName('user').setDescription('Info about someone').addUserOption(o => o.setName('user').setDescription('Who')), i => userCard(i, i.options.getUser('user') || i.user));
  B.menu(new CM().setName('User info').setType(ApplicationCommandType.User), i => userCard(i, i.targetUser, true));
  async function userCard(i, u, eph) {
    u = await u.fetch().catch(() => u); const m = i.guild ? await i.guild.members.fetch(u.id).catch(() => null) : null;
    const lv = m && db.get('SELECT level, xp, msgs FROM levels WHERE guild = ? AND user = ?', i.guild.id, u.id);
    const warns = m && db.get('SELECT COUNT(*) AS n FROM cases WHERE guild = ? AND user = ? AND type = \'warn\' AND active = 1', i.guild.id, u.id).n;
    const inv = m && db.get('SELECT inviter FROM invites WHERE guild = ? AND user = ?', i.guild.id, u.id);
    const act = m?.presence?.activities?.filter(a => a.type !== 4).map(a => `${['playing', 'streaming', 'listening to', 'watching', '', 'competing in'][a.type] || ''} **${a.name}**${a.details ? ` · ${a.details}` : ''}`).join('\n');
    say(i, embed(`${u}${u.bot ? ' 🤖' : ''}${m?.premiumSince ? ' 💎' : ''}`, {
      author: { name: u.tag, iconURL: u.displayAvatarURL() }, thumb: (m || u).displayAvatarURL({ size: 512 }), image: u.bannerURL?.({ size: 1024 }) || null, color: u.accentColor || COLOR.pink, fields: [
        { name: 'id', value: `\`${u.id}\``, inline: true }, { name: 'account made', value: ts(u.createdTimestamp, 'D') + '\n' + ts(u.createdTimestamp), inline: true },
        m && { name: 'joined', value: ts(m.joinedTimestamp, 'D') + '\n' + ts(m.joinedTimestamp), inline: true },
        m && { name: `roles (${m.roles.cache.size - 1})`, value: cut(m.roles.cache.filter(r => r.id !== i.guild.id).sort((a, b) => b.position - a.position).map(r => `${r}`).join(' ') || '—', 1000) },
        lv && { name: 'level', value: `${lv.level} · ${num(lv.msgs)} msgs`, inline: true }, m && warns ? { name: 'warnings', value: String(warns), inline: true } : null,
        inv?.inviter && { name: 'invited by', value: `<@${inv.inviter}>`, inline: true }, act && { name: 'doing', value: cut(act, 1000) },
        m?.communicationDisabledUntilTimestamp > Date.now() && { name: 'timed out', value: `until ${ts(m.communicationDisabledUntilTimestamp)}` },
      ],
    }), { ephemeral: !!eph });
  }
  infoSlash(new S().setName('server').setDescription('Info about this server'), async i => {
    const g = i.guild, owner = await g.fetchOwner().catch(() => null), ch = g.channels.cache;
    say(i, embed(g.description || '', {
      title: g.name, thumb: g.iconURL({ size: 512 }), image: g.bannerURL({ size: 1024 }), fields: [
        { name: 'owner', value: owner ? `${owner}` : '?', inline: true }, { name: 'made', value: ts(g.createdTimestamp, 'D'), inline: true }, { name: 'members', value: num(g.memberCount), inline: true },
        { name: 'channels', value: `${ch.filter(c => c.type === ChannelType.GuildText).size} text · ${ch.filter(c => c.isVoiceBased()).size} voice · ${ch.filter(c => c.type === ChannelType.GuildCategory).size} categories`, inline: true },
        { name: 'roles', value: String(g.roles.cache.size - 1), inline: true }, { name: 'emojis', value: `${g.emojis.cache.size} · stickers ${g.stickers.cache.size}`, inline: true },
        { name: 'boosts', value: `${g.premiumSubscriptionCount || 0} (level ${g.premiumTier})`, inline: true }, { name: 'verification', value: String(['none', 'low', 'medium', 'high', 'highest'][g.verificationLevel]), inline: true },
        { name: 'id', value: `\`${g.id}\``, inline: true }, g.vanityURLCode && { name: 'vanity', value: `discord.gg/${g.vanityURLCode}`, inline: true }],
    }));
  });
  infoSlash(new S().setName('members').setDescription('How many members'), async i => {
    await i.guild.members.fetch().catch(() => { }); const all = i.guild.members.cache, bots = all.filter(m => m.user.bot).size;
    const day = new Date().toISOString().slice(0, 10), st = db.get('SELECT joins, leaves FROM stats WHERE guild = ? AND day = ?', i.guild.id, day);
    say(i, embed(`**${num(i.guild.memberCount)}** members · ${num(all.size - bots)} people · ${num(bots)} bots${st ? `\ntoday: +${st.joins} / −${st.leaves}` : ''}`, { title: i.guild.name }));
  });
  infoSlash(new S().setName('role').setDescription('Info about a role').addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true)), async i => {
    const r = i.options.getRole('role');
    say(i, embed(`${r}`, { color: r.color || COLOR.pink, fields: [{ name: 'id', value: `\`${r.id}\``, inline: true }, { name: 'color', value: r.hexColor, inline: true }, { name: 'members', value: String(r.members.size), inline: true }, { name: 'position', value: String(r.position), inline: true }, { name: 'shown separately', value: r.hoist ? 'yes' : 'no', inline: true }, { name: 'mentionable', value: r.mentionable ? 'yes' : 'no', inline: true }, { name: 'made', value: ts(r.createdTimestamp, 'D'), inline: true }, { name: 'key permissions', value: cut(r.permissions.toArray().filter(p => /Admin|Manage|Ban|Kick|Moderate|Mention/.test(p)).join(', ') || '—', 1000) }] }));
  });
  infoSlash(new S().setName('channel').setDescription('Info about a channel').addChannelOption(o => o.setName('channel').setDescription('Channel')), async i => {
    const c = i.options.getChannel('channel') || i.channel;
    say(i, embed(`${c}${c.topic ? `\n${c.topic}` : ''}`, { fields: [{ name: 'id', value: `\`${c.id}\``, inline: true }, { name: 'type', value: ChannelType[c.type], inline: true }, { name: 'made', value: ts(c.createdTimestamp, 'D'), inline: true }, c.parent && { name: 'category', value: c.parent.name, inline: true }, c.rateLimitPerUser && { name: 'slowmode', value: dur(c.rateLimitPerUser * 1000), inline: true }, c.bitrate && { name: 'bitrate', value: `${c.bitrate / 1000} kbps`, inline: true }, c.nsfw && { name: 'nsfw', value: 'yes', inline: true }] }));
  });
  infoSlash(new S().setName('avatar').setDescription('See someone\'s avatar big').addUserOption(o => o.setName('user').setDescription('Who')).addBooleanOption(o => o.setName('global').setDescription('Their main avatar instead of their server one')), async i => {
    const u = i.options.getUser('user') || i.user, m = i.guild ? await i.guild.members.fetch(u.id).catch(() => null) : null;
    const url = (i.options.getBoolean('global') || !m ? u : m).displayAvatarURL({ size: 4096 });
    say(i, { embeds: [embed(null, { author: { name: u.username, iconURL: u.displayAvatarURL() }, image: url })], components: [new ActionRowBuilder().addComponents(['png', 'jpg', 'webp'].map(f => new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(f).setURL(url.replace(/\.(webp|png|jpg|gif)/, '.' + f))))] });
  });
  infoSlash(new S().setName('banner').setDescription('See someone\'s profile banner').addUserOption(o => o.setName('user').setDescription('Who')), async i => {
    const u = await (i.options.getUser('user') || i.user).fetch(true); const url = u.bannerURL({ size: 4096 });
    url ? say(i, embed(null, { author: { name: u.username, iconURL: u.displayAvatarURL() }, image: url })) : fail(i, `${u.username} has no banner${u.hexAccentColor ? ` (their profile color is ${u.hexAccentColor})` : ''}.`);
  });
  infoSlash(new S().setName('firstmessage').setDescription('Jump to the first message in this channel'), async i => {
    const m = (await i.channel.messages.fetch({ after: '0', limit: 1 })).first(); m ? say(i, embed(`[jump to the first message](${m.url})\nby ${m.author} ${ts(m.createdTimestamp)}\n> ${cut(m.content, 300)}`)) : fail(i, 'No messages here.');
  });

  B.slash(new S().setName('emoji').setDescription('Emoji tools')
    .addSubcommand(s => s.setName('big').setDescription('Show an emoji big').addStringOption(o => o.setName('emoji').setDescription('A custom emoji').setRequired(true)))
    .addSubcommand(s => s.setName('steal').setDescription('Add an emoji from another server to this one').addStringOption(o => o.setName('emoji').setDescription('A custom emoji or an image link').setRequired(true)).addStringOption(o => o.setName('name').setDescription('Name').setMaxLength(32)))
    .addSubcommand(s => s.setName('list').setDescription('All emojis in this server')), async i => {
    const sub = i.options.getSubcommand();
    if (sub === 'list') return say(i, embed(cut(i.guild.emojis.cache.map(e => `${e}`).join(' ') || 'No emojis.', 4000), { title: `emojis · ${i.guild.emojis.cache.size}` }));
    const raw = i.options.getString('emoji'), m = raw.match(/<(a?):(\w+):(\d+)>/);
    const url = m ? `https://cdn.discordapp.com/emojis/${m[3]}.${m[1] ? 'gif' : 'png'}?size=512` : /^https?:\/\//.test(raw) ? raw : null;
    if (!url) return fail(i, 'Give a custom emoji (not a normal one) or an image link.');
    if (sub === 'big') return say(i, embed(m ? `\`:${m[2]}:\` · \`${m[3]}\`` : null, { image: url }));
    if (!i.member.permissions.has(P.ManageGuildExpressions)) return fail(i, 'You need the Manage Expressions permission.');
    const e = await i.guild.emojis.create({ attachment: url, name: (i.options.getString('name') || m?.[2] || 'emoji').replace(/\W/g, '_') });
    ok(i, `Added ${e} \`:${e.name}:\``);
  });

  B.slash(new S().setName('poll').setDescription('Make a Discord poll').addStringOption(o => o.setName('question').setDescription('Question').setRequired(true).setMaxLength(300))
    .addStringOption(o => o.setName('answers').setDescription('Answers separated by | (up to 10)').setRequired(true))
    .addIntegerOption(o => o.setName('hours').setDescription('How long (default 24)').setMinValue(1).setMaxValue(768)).addBooleanOption(o => o.setName('multiple').setDescription('Allow more than one answer')), async i => {
    const answers = i.options.getString('answers').split('|').map(x => x.trim()).filter(Boolean).slice(0, 10);
    if (answers.length < 2) return fail(i, 'Give at least 2 answers, separated by `|`.');
    await i.reply({ poll: { question: { text: i.options.getString('question') }, answers: answers.map(a => { const em = a.match(/^(\p{Extended_Pictographic})\s*(.*)$/u); return em ? { text: em[2].slice(0, 55) || em[1], emoji: em[1] } : { text: a.slice(0, 55) }; }), duration: i.options.getInteger('hours') || 24, allowMultiselect: !!i.options.getBoolean('multiple') } });
  });
  B.slash(new S().setName('afk').setDescription('Tell people you\'re away; bear tells anyone who pings you').addStringOption(o => o.setName('reason').setDescription('Why').setMaxLength(200)), async i => {
    db.run('INSERT INTO afk (guild, user, reason, at) VALUES (?, ?, ?, ?) ON CONFLICT (guild, user) DO UPDATE SET reason = excluded.reason, at = excluded.at', i.guild.id, i.user.id, i.options.getString('reason') || 'afk', Date.now());
    if (i.member.manageable && !i.member.displayName.startsWith('[AFK]')) await i.member.setNickname(('[AFK] ' + i.member.displayName).slice(0, 32)).catch(() => { });
    ok(i, `You're AFK: ${i.options.getString('reason') || 'afk'}`);
  });
  B.on('messageCreate', async m => {
    if (!m.guild || m.author.bot) return;
    const me = db.get('SELECT * FROM afk WHERE guild = ? AND user = ?', m.guild.id, m.author.id);
    if (me && Date.now() - me.at > 10e3) {
      db.run('DELETE FROM afk WHERE guild = ? AND user = ?', m.guild.id, m.author.id);
      if (m.member?.manageable && m.member.displayName.startsWith('[AFK] ')) await m.member.setNickname(m.member.displayName.slice(6) || null).catch(() => { });
      const r = await m.reply({ embeds: [embed(`welcome back ${m.author}, you were away for ${dur(Date.now() - me.at)} 🧸`, { color: COLOR.ok })], allowedMentions: { repliedUser: false } }).catch(() => null);
      if (r) setTimeout(() => r.delete().catch(() => { }), 8000);
    }
    for (const u of m.mentions.users.values()) {
      const a = db.get('SELECT * FROM afk WHERE guild = ? AND user = ?', m.guild.id, u.id);
      if (a && u.id !== m.author.id) { await m.reply({ embeds: [embed(`💤 **${u.username}** is AFK: ${a.reason} (${ts(a.at)})`, { color: COLOR.info })], allowedMentions: { repliedUser: false } }).catch(() => { }); break; }
    }
  });
  B.slash(new S().setName('snipe').setDescription('Show the last deleted message here').setDefaultMemberPermissions(P.ManageMessages), async i => {
    const s = snipes.get(i.channelId); if (!s) return fail(i, 'Nothing to snipe.');
    say(i, embed(s.content || '*(file)*', { author: { name: s.author.tag, iconURL: s.author.displayAvatarURL() }, image: s.file, footer: 'deleted', time: new Date(s.at) }));
  });
  B.slash(new S().setName('editsnipe').setDescription('Show the last edited message here').setDefaultMemberPermissions(P.ManageMessages), async i => {
    const s = edits.get(i.channelId); if (!s) return fail(i, 'Nothing to snipe.');
    say(i, embed(`**Before:** ${cut(s.before, 1800)}\n**After:** ${cut(s.after, 1800)}\n[jump](${s.url})`, { author: { name: s.author.tag, iconURL: s.author.displayAvatarURL() }, time: new Date(s.at) }));
  });
  B.slash(new S().setName('say').setDescription('Make bear say something').setDefaultMemberPermissions(P.ManageMessages)
    .addStringOption(o => o.setName('text').setDescription('Text (\\n for a new line)').setRequired(true).setMaxLength(2000)).addChannelOption(o => o.setName('channel').setDescription('Where').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
    .addStringOption(o => o.setName('reply_to').setDescription('Message ID to reply to')), async i => {
    const ch = i.options.getChannel('channel') || i.channel, text = i.options.getString('text').replace(/\\n/g, '\n');
    if (!ch.permissionsFor(i.member).has(P.SendMessages)) return fail(i, 'You can\'t send messages there.');
    await ch.send({ content: text, allowedMentions: { parse: i.member.permissions.has(P.MentionEveryone) ? ['users', 'roles', 'everyone'] : ['users'] }, ...(i.options.getString('reply_to') ? { reply: { messageReference: i.options.getString('reply_to'), failIfNotExists: false } } : {}) });
    ok(i, 'Sent.', { ephemeral: true });
  });
  B.slash(new S().setName('embed').setDescription('Build a nice embed message').setDefaultMemberPermissions(P.ManageMessages).addChannelOption(o => o.setName('channel').setDescription('Where').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)), async i => {
    const ch = i.options.getChannel('channel') || i.channel;
    const f = (id, label, style, req = false, max = 4000) => new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(style).setRequired(req).setMaxLength(max));
    await i.showModal(new ModalBuilder().setCustomId('emb:' + ch.id).setTitle('embed builder').addComponents(f('title', 'title', TextInputStyle.Short, false, 256), f('desc', 'text', TextInputStyle.Paragraph, true), f('color', 'color (hex, e.g. #ff8fc0)', TextInputStyle.Short, false, 7), f('image', 'image link', TextInputStyle.Short, false, 500), f('footer', 'footer', TextInputStyle.Short, false, 200)));
  });
  B.modal('emb', async (i, chId) => {
    const ch = i.guild.channels.cache.get(chId), v = k => i.fields.getTextInputValue(k)?.trim();
    const color = /^#?[0-9a-f]{6}$/i.test(v('color') || '') ? parseInt(v('color').replace('#', ''), 16) : COLOR.pink;
    await ch.send({ embeds: [embed(v('desc'), { title: v('title') || null, color, image: /^https?:\/\//.test(v('image') || '') ? v('image') : null, footer: v('footer') || null })] });
    ok(i, 'Embed sent.', { ephemeral: true });
  });
  B.slash(new S().setName('calc').setDescription('Calculator').addStringOption(o => o.setName('math').setDescription('e.g. (12 + 4) * 3 ^ 2').setRequired(true).setMaxLength(200)), async i => {
    try { say(i, `🧮 \`${i.options.getString('math')}\` = **${num(calc(i.options.getString('math')))}**`); } catch (e) { fail(i, e.message); }
  });
  B.slash(new S().setName('timestamp').setDescription('Make a time that shows in everyone\'s own time zone').addStringOption(o => o.setName('in').setDescription('e.g. 2h, 3d 4h, or a date like 2027-01-01 18:00').setRequired(true)), async i => {
    const v = i.options.getString('in'), d = parseTime(v), t = d ? Date.now() + d : Date.parse(v);
    if (!t || isNaN(t)) return fail(i, 'Give a duration like `2h` or a date like `2027-01-01 18:00`.');
    const s = Math.floor(t / 1000); say(i, embed(['t', 'T', 'd', 'D', 'f', 'F', 'R'].map(f => `<t:${s}:${f}> → \`<t:${s}:${f}>\``).join('\n'), { title: 'timestamps' }), { ephemeral: true });
  });
  B.slash(new S().setName('color').setDescription('Show a color').addStringOption(o => o.setName('hex').setDescription('e.g. #ff8fc0 (empty = random)')), async i => {
    const h = (i.options.getString('hex') || Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0')).replace('#', '');
    if (!/^[0-9a-f]{6}$/i.test(h)) return fail(i, 'Use a hex color like `#ff8fc0`.');
    const n = parseInt(h, 16), r = n >> 16, g = n >> 8 & 255, b = n & 255;
    say(i, embed(`**#${h}** · rgb(${r}, ${g}, ${b})`, { color: n, thumb: `https://singlecolorimage.com/get/${h}/200x200` }));
  });
  B.slash(new S().setName('weather').setDescription('The weather somewhere').addStringOption(o => o.setName('place').setDescription('City').setRequired(true)), async i => {
    await i.deferReply();
    const geo = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(i.options.getString('place'))}`).then(r => r.json()).catch(() => null);
    const p = geo?.results?.[0]; if (!p) return fail(i, 'I couldn\'t find that place.');
    const w = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1`).then(r => r.json()).catch(() => null);
    if (!w?.current) return fail(i, 'The weather service didn\'t answer.');
    const code = w.current.weather_code, icon = code === 0 ? '☀️ clear' : code < 3 ? '🌤️ partly cloudy' : code === 3 ? '☁️ cloudy' : code < 50 ? '🌫️ fog' : code < 70 ? '🌧️ rain' : code < 80 ? '🌨️ snow' : code < 90 ? '🌦️ showers' : '⛈️ storm';
    say(i, embed(`${icon}\n**${Math.round(w.current.temperature_2m)}°C** (feels ${Math.round(w.current.apparent_temperature)}°C) · today ${Math.round(w.daily.temperature_2m_min[0])}–${Math.round(w.daily.temperature_2m_max[0])}°C\n💧 ${w.current.relative_humidity_2m}% · 💨 ${Math.round(w.current.wind_speed_10m)} km/h`, { title: `${p.name}${p.country ? ', ' + p.country : ''}`, footer: 'open-meteo.com' }));
  });
  B.slash(new S().setName('dashboard').setDescription('Open bear\'s dashboard (login link just for you)'), async i => {
    const { loginLink } = await import('../dashboard-link.js');
    await i.deferReply({ flags: 64 });
    const url = await loginLink(i.user, i.client).catch(e => { throw new Error('dashboard: ' + e.message); });
    if (!url) return say(i, 'The dashboard isn\'t connected yet. The owner pairs it once from the bear console.', { ephemeral: true });
    say(i, { embeds: [embed('your private login link (works once, for 10 minutes). don\'t share it 🧸', { color: COLOR.pink })], components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setURL(url).setLabel('open the dashboard'))] }, { ephemeral: true });
  });
  B.menu(new CM().setName('Bookmark').setType(ApplicationCommandType.Message), async i => {
    const m = i.targetMessage;
    await i.user.send({ embeds: [embed(`${cut(m.content || '*(no text)*', 3500)}\n\n[jump to message](${m.url})`, { author: { name: m.author.tag, iconURL: m.author.displayAvatarURL() }, footer: `bookmarked from ${i.guild?.name || 'DMs'}`, image: m.attachments.first()?.contentType?.startsWith('image') ? m.attachments.first().url : null })] })
      .then(() => ok(i, 'Saved to your DMs 🔖', { ephemeral: true })).catch(() => fail(i, 'I can\'t DM you. Open your DMs for this server.'));
  });
  B.menu(new CM().setName('Report to mods').setType(ApplicationCommandType.Message), async i => {
    const m = i.targetMessage, s = settings(i.guild), ch = i.guild.channels.cache.get(s.modLogChannel || s.logChannel);
    if (!ch) return fail(i, 'This server has no log channel set up (/logs channel).');
    await ch.send({ embeds: [embed(`🚩 **Reported message** by ${i.user} · [jump](${m.url})\n**Author:** ${m.author} (\`${m.author.id}\`)\n\n${cut(m.content || '*(no text)*', 3000)}`, { color: COLOR.bad, time: true })] });
    ok(i, 'Thanks, the mods have been told. 🧸', { ephemeral: true });
  });
}
