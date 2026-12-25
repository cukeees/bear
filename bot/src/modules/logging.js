// Server logs: messages edited/deleted, joins/leaves, bans, roles, nicknames, voice, channels, invites, server changes.
import { SlashCommandBuilder as S, PermissionFlagsBits as P, AuditLogEvent, ChannelType, AttachmentBuilder } from 'discord.js';
import { B } from '../bear.js';
import { settings, update, db } from '../db.js';
import { embed, ok, cut, ts, COLOR } from '../util.js';

const today = () => new Date().toISOString().slice(0, 10);
export const stat = (g, k) => db.run(`INSERT INTO stats (guild, day, ${k}) VALUES (?, ?, 1) ON CONFLICT (guild, day) DO UPDATE SET ${k} = ${k} + 1`, g, today());

async function channelFor(guild, id) { if (!id) return null; const ch = guild.channels.cache.get(id) || await guild.channels.fetch(id).catch(() => null); return ch?.isTextBased() ? ch : null; }
export async function sendLog(guild, kind, e, files) {
  const s = settings(guild); if (!s.logChannel || s.logs[kind] === false) return;
  const ch = await channelFor(guild, s.logChannel); if (!ch) return;
  await ch.send({ embeds: [e], files }).catch(() => { });
}
export async function sendModLog(guild, e) {
  const s = settings(guild); const ch = await channelFor(guild, s.modLogChannel || s.logChannel); if (!ch) return;
  if (!s.modLogChannel && s.logs.moderation === false) return;
  await ch.send({ embeds: [e] }).catch(() => { });
}
const who = u => u ? `${u} · \`${u.tag || u.username}\` (${u.id})` : 'someone';
async function auditor(guild, type, targetId) {
  try {
    const logs = await guild.fetchAuditLogs({ type, limit: 5 });
    const e = logs.entries.find(x => (!targetId || x.target?.id === targetId) && Date.now() - x.createdTimestamp < 15e3);
    return e ? { by: e.executor, reason: e.reason } : null;
  } catch { return null; }
}
// invite tracking: who invited whom
const invCache = new Map();
async function cacheInvites(g) { try { const inv = await g.invites.fetch(); invCache.set(g.id, new Map(inv.map(x => [x.code, { uses: x.uses, inviter: x.inviter?.id }]))); } catch { } }

export function register() {
  B.slash(new S().setName('logs').setDescription('Where bear posts server logs').setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand(s => s.setName('channel').setDescription('Set the log channel').addChannelOption(o => o.setName('channel').setDescription('Channel (empty = off)').addChannelTypes(ChannelType.GuildText)))
    .addSubcommand(s => s.setName('modchannel').setDescription('A separate channel for moderation cases').addChannelOption(o => o.setName('channel').setDescription('Channel (empty = use the log channel)').addChannelTypes(ChannelType.GuildText)))
    .addSubcommand(s => s.setName('toggle').setDescription('Turn a kind of log on or off')
      .addStringOption(o => o.setName('kind').setDescription('Which').setRequired(true).addChoices(...['messages', 'members', 'moderation', 'voice', 'roles', 'channels', 'server', 'invites'].map(k => ({ name: k, value: k }))))
      .addBooleanOption(o => o.setName('on').setDescription('On or off').setRequired(true)))
    .addSubcommand(s => s.setName('show').setDescription('What is being logged')), async i => {
    const sub = i.options.getSubcommand();
    if (sub === 'channel') { const c = i.options.getChannel('channel'); update(i.guild, s => { s.logChannel = c?.id || null; }); return ok(i, c ? `Logs go to ${c}.` : 'Logs are off.'); }
    if (sub === 'modchannel') { const c = i.options.getChannel('channel'); update(i.guild, s => { s.modLogChannel = c?.id || null; }); return ok(i, c ? `Moderation cases go to ${c}.` : 'Moderation cases go to the log channel.'); }
    if (sub === 'toggle') { update(i.guild, s => { s.logs[i.options.getString('kind')] = i.options.getBoolean('on'); }); return ok(i, `**${i.options.getString('kind')}** logs are ${i.options.getBoolean('on') ? 'on' : 'off'}.`); }
    const s = settings(i.guild);
    ok(i, `Log channel: ${s.logChannel ? `<#${s.logChannel}>` : '**off**'}\nMod cases: ${s.modLogChannel ? `<#${s.modLogChannel}>` : 'same as logs'}\n${Object.entries(s.logs).map(([k, v]) => `${v ? '🟢' : '⚫'} ${k}`).join('\n')}`);
  });

  B.on('clientReady', async c => { for (const g of c.guilds.cache.values()) await cacheInvites(g); });
  B.on('inviteCreate', inv => cacheInvites(inv.guild));
  B.on('inviteDelete', inv => cacheInvites(inv.guild));

  B.on('messageDelete', async m => {
    if (B.quiet.delete(m.id)) return;
    if (!m.guild || m.author?.bot || m.partial && !m.content) return;
    const files = m.attachments.size ? `\n**Files:** ${m.attachments.map(a => a.name).join(', ')}` : '';
    sendLog(m.guild, 'messages', embed(`🗑️ **Message deleted** in ${m.channel}\n**Author:** ${who(m.author)}${files}\n\n${cut(m.content || '*(no text)*', 3500)}`, { color: COLOR.bad, time: true, footer: `message ${m.id}` }));
  });
  B.on('messageDeleteBulk', async (msgs, ch) => {
    if (!ch.guild) return;
    const text = [...msgs.values()].reverse().map(m => `[${new Date(m.createdTimestamp).toISOString()}] ${m.author?.tag || '?'}: ${m.content || ''}${m.attachments?.size ? ' [files: ' + m.attachments.map(a => a.url).join(' ') + ']' : ''}`).join('\n');
    sendLog(ch.guild, 'messages', embed(`🧹 **${msgs.size} messages purged** in ${ch}`, { color: COLOR.bad, time: true }), [new AttachmentBuilder(Buffer.from(text), { name: `purged-${ch.name}.txt` })]);
  });
  B.on('messageUpdate', async (a, b) => {
    if (!b.guild || b.author?.bot || a.content === b.content || a.partial) return;
    sendLog(b.guild, 'messages', embed(`✏️ **Message edited** in ${b.channel} · [jump](${b.url})\n**Author:** ${who(b.author)}\n\n**Before:** ${cut(a.content || '—', 1700)}\n**After:** ${cut(b.content || '—', 1700)}`, { color: COLOR.warn, time: true }));
  });
  B.on('guildMemberAdd', async m => {
    stat(m.guild.id, 'joins');
    const age = Date.now() - m.user.createdTimestamp;
    let invited = '';
    try {
      const before = invCache.get(m.guild.id) || new Map(); const now = await m.guild.invites.fetch();
      const used = now.find(x => (before.get(x.code)?.uses ?? 0) < x.uses);
      invCache.set(m.guild.id, new Map(now.map(x => [x.code, { uses: x.uses, inviter: x.inviter?.id }])));
      if (used) { invited = `\n**Invited by:** <@${used.inviter?.id}> (\`${used.code}\`, ${used.uses} uses)`; db.run('INSERT INTO invites (guild, user, inviter, code, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (guild, user) DO UPDATE SET inviter = excluded.inviter, code = excluded.code, at = excluded.at', m.guild.id, m.id, used.inviter?.id || null, used.code, Date.now()); }
      else if (m.guild.vanityURLCode) invited = '\n**Joined with:** the vanity link';
    } catch { }
    sendLog(m.guild, 'members', embed(`📥 **Member joined** · ${who(m.user)}\n**Account made:** ${ts(m.user.createdTimestamp)}${age < 7 * 86400e3 ? ' ⚠️ **new account**' : ''}${invited}\n**Members:** ${m.guild.memberCount}`, { color: COLOR.ok, thumb: m.user.displayAvatarURL(), time: true }));
  });
  B.on('guildMemberRemove', async m => {
    stat(m.guild.id, 'leaves');
    const kick = await auditor(m.guild, AuditLogEvent.MemberKick, m.id);
    const roles = m.roles?.cache?.filter(r => r.id !== m.guild.id).map(r => `${r}`).join(' ') || '—';
    sendLog(m.guild, 'members', embed(`${kick ? '👢 **Member kicked**' : '📤 **Member left**'} · ${who(m.user)}\n**Joined:** ${m.joinedTimestamp ? ts(m.joinedTimestamp) : '?'}\n**Roles:** ${cut(roles, 900)}${kick ? `\n**By:** ${kick.by}${kick.reason ? ` — ${kick.reason}` : ''}` : ''}`, { color: COLOR.bad, thumb: m.user.displayAvatarURL(), time: true }));
  });
  B.on('guildBanAdd', async ban => {
    const a = await auditor(ban.guild, AuditLogEvent.MemberBanAdd, ban.user.id);
    if (a?.by?.id === B.client.user.id) return; // bear's own bans are already in the case log
    sendLog(ban.guild, 'moderation', embed(`🔨 **Banned** · ${who(ban.user)}${a ? `\n**By:** ${a.by}${a.reason ? `\n**Reason:** ${a.reason}` : ''}` : ''}`, { color: COLOR.bad, time: true }));
  });
  B.on('guildBanRemove', async ban => sendLog(ban.guild, 'moderation', embed(`🕊️ **Unbanned** · ${who(ban.user)}`, { color: COLOR.ok, time: true })));
  B.on('guildMemberUpdate', async (a, b) => {
    if (a.partial) return;
    if (a.nickname !== b.nickname) sendLog(b.guild, 'members', embed(`🏷️ **Nickname** · ${who(b.user)}\n**Before:** ${a.nickname || '—'}\n**After:** ${b.nickname || '—'}`, { color: COLOR.info, time: true }));
    const added = b.roles.cache.filter(r => !a.roles.cache.has(r.id)), removed = a.roles.cache.filter(r => !b.roles.cache.has(r.id));
    if (added.size || removed.size) sendLog(b.guild, 'roles', embed(`🎭 **Roles changed** · ${who(b.user)}${added.size ? `\n**Added:** ${added.map(r => `${r}`).join(' ')}` : ''}${removed.size ? `\n**Removed:** ${removed.map(r => `${r}`).join(' ')}` : ''}`, { color: COLOR.info, time: true }));
    if (!a.communicationDisabledUntilTimestamp && b.communicationDisabledUntilTimestamp > Date.now()) {
      const au = await auditor(b.guild, AuditLogEvent.MemberUpdate, b.id);
      if (au?.by?.id !== B.client.user.id) sendLog(b.guild, 'moderation', embed(`🔇 **Timed out** · ${who(b.user)} until ${ts(b.communicationDisabledUntilTimestamp, 'f')}${au ? `\n**By:** ${au.by}${au.reason ? ` — ${au.reason}` : ''}` : ''}`, { color: COLOR.warn, time: true }));
    }
    if (a.premiumSince !== b.premiumSince && b.premiumSince) sendLog(b.guild, 'members', embed(`💎 **${b.user} boosted the server!**`, { color: COLOR.pink, time: true }));
  });
  B.on('userUpdate', async (a, b) => {
    if (a.partial || a.username === b.username && a.avatar === b.avatar) return;
    for (const g of B.client.guilds.cache.values()) if (g.members.cache.has(b.id)) sendLog(g, 'members', embed(`👤 **Profile changed** · ${who(b)}${a.username !== b.username ? `\n**Username:** ${a.username} → ${b.username}` : ''}${a.avatar !== b.avatar ? '\n**New avatar**' : ''}`, { color: COLOR.info, thumb: b.displayAvatarURL(), time: true }));
  });
  B.on('voiceStateUpdate', async (a, b) => {
    const m = b.member || a.member; if (!m || m.user.bot) return;
    let t = null;
    if (!a.channelId && b.channelId) t = `🔊 ${who(m.user)} joined ${b.channel}`;
    else if (a.channelId && !b.channelId) t = `🔇 ${who(m.user)} left ${a.channel}`;
    else if (a.channelId !== b.channelId) t = `🔀 ${who(m.user)} moved ${a.channel} → ${b.channel}`;
    else if (a.serverMute !== b.serverMute) t = `${b.serverMute ? '🔇 server-muted' : '🔊 server-unmuted'} ${who(m.user)}`;
    else if (a.serverDeaf !== b.serverDeaf) t = `${b.serverDeaf ? '🙉 server-deafened' : '👂 server-undeafened'} ${who(m.user)}`;
    if (t) sendLog(b.guild, 'voice', embed(t, { color: COLOR.info, time: true }));
  });
  B.on('channelCreate', ch => ch.guild && sendLog(ch.guild, 'channels', embed(`➕ **Channel created** · ${ch} (\`${ch.name}\`)`, { color: COLOR.ok, time: true })));
  B.on('channelDelete', ch => ch.guild && sendLog(ch.guild, 'channels', embed(`➖ **Channel deleted** · \`#${ch.name}\``, { color: COLOR.bad, time: true })));
  B.on('channelUpdate', (a, b) => { if (b.guild && a.name !== b.name) sendLog(b.guild, 'channels', embed(`✏️ **Channel renamed** · \`${a.name}\` → ${b}`, { color: COLOR.info, time: true })); });
  B.on('roleCreate', r => sendLog(r.guild, 'roles', embed(`➕ **Role created** · ${r}`, { color: COLOR.ok, time: true })));
  B.on('roleDelete', r => sendLog(r.guild, 'roles', embed(`➖ **Role deleted** · \`${r.name}\``, { color: COLOR.bad, time: true })));
  B.on('roleUpdate', (a, b) => {
    const ch = [];
    if (a.name !== b.name) ch.push(`**Name:** ${a.name} → ${b.name}`);
    if (a.hexColor !== b.hexColor) ch.push(`**Color:** ${a.hexColor} → ${b.hexColor}`);
    if (a.permissions.bitfield !== b.permissions.bitfield) { const add = b.permissions.toArray().filter(p => !a.permissions.has(p)), rem = a.permissions.toArray().filter(p => !b.permissions.has(p)); if (add.length) ch.push(`**+ perms:** ${add.join(', ')}`); if (rem.length) ch.push(`**− perms:** ${rem.join(', ')}`); }
    if (ch.length) sendLog(b.guild, 'roles', embed(`🎭 **Role updated** · ${b}\n${ch.join('\n')}`, { color: COLOR.info, time: true }));
  });
  B.on('guildUpdate', (a, b) => {
    const ch = [];
    if (a.name !== b.name) ch.push(`**Name:** ${a.name} → ${b.name}`);
    if (a.icon !== b.icon) ch.push('**New icon**');
    if (a.vanityURLCode !== b.vanityURLCode) ch.push(`**Vanity:** ${a.vanityURLCode || '—'} → ${b.vanityURLCode || '—'}`);
    if (a.verificationLevel !== b.verificationLevel) ch.push(`**Verification level:** ${a.verificationLevel} → ${b.verificationLevel}`);
    if (ch.length) sendLog(b, 'server', embed(`🏠 **Server updated**\n${ch.join('\n')}`, { color: COLOR.info, time: true }));
  });
  B.on('emojiCreate', e => sendLog(e.guild, 'server', embed(`😀 **Emoji added** · ${e} \`:${e.name}:\``, { color: COLOR.ok, time: true })));
  B.on('emojiDelete', e => sendLog(e.guild, 'server', embed(`😶 **Emoji removed** · \`:${e.name}:\``, { color: COLOR.bad, time: true })));
  B.on('threadCreate', (t, isNew) => isNew && t.guild && sendLog(t.guild, 'channels', embed(`🧵 **Thread created** · ${t} in <#${t.parentId}>`, { color: COLOR.ok, time: true })));
  B.on('inviteCreate', inv => inv.guild && sendLog(inv.guild, 'invites', embed(`🔗 **Invite made** · \`${inv.code}\` by ${inv.inviter || 'someone'} for ${inv.channel}${inv.maxUses ? ` · ${inv.maxUses} uses` : ''}${inv.expiresTimestamp ? ` · ends ${ts(inv.expiresTimestamp)}` : ''}`, { color: COLOR.info, time: true })));
}
