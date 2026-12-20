// Welcome + goodbye messages, auto roles, verification button, sticky roles (given back when someone rejoins).
import { SlashCommandBuilder as S, PermissionFlagsBits as P, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { B } from '../bear.js';
import { settings, update } from '../db.js';
import { embed, ok, fail, fill, COLOR, say } from '../util.js';

async function greet(member, kind) {
  const s = settings(member.guild), w = s[kind]; if (!w.enabled || !w.channel) return;
  const ch = member.guild.channels.cache.get(w.channel); if (!ch?.isTextBased()) return;
  const text = fill(w.message, member);
  if (kind === 'welcome' && w.embed) await ch.send({ content: `${member}`, embeds: [embed(text, { color: COLOR.pink, thumb: member.user.displayAvatarURL({ size: 256 }), title: `welcome to ${member.guild.name}` })], allowedMentions: { users: [member.id] } }).catch(() => { });
  else await ch.send({ content: text, allowedMentions: { users: kind === 'welcome' ? [member.id] : [] } }).catch(() => { });
}

export function register() {
  B.on('guildMemberAdd', async m => {
    const s = settings(m.guild);
    const roles = (m.user.bot ? s.botRoles : s.autoroles).filter(r => m.guild.roles.cache.has(r));
    const back = s.restoreRoles ? (s.persistRoles[m.id] || []).filter(r => { const role = m.guild.roles.cache.get(r); return role && !role.managed && role.position < m.guild.members.me.roles.highest.position; }) : [];
    if (roles.length || back.length) await m.roles.add([...new Set([...roles, ...back])], back.length ? 'roles given back after rejoining' : 'auto role').catch(() => { });
    if (m.user.bot) return;
    await greet(m, 'welcome');
    if (s.welcome.dm && s.welcome.dmMessage) await m.send({ embeds: [embed(fill(s.welcome.dmMessage, m), { title: m.guild.name, thumb: m.guild.iconURL() })] }).catch(() => { });
  });
  B.on('guildMemberRemove', async m => {
    if (m.user.bot) return;
    const s = settings(m.guild);
    if (s.restoreRoles && m.roles?.cache?.size > 1) update(m.guild, x => { x.persistRoles[m.id] = m.roles.cache.filter(r => r.id !== m.guild.id && !r.managed).map(r => r.id); });
    await greet(m, 'goodbye');
  });

  B.slash(new S().setName('welcome').setDescription('Welcome and goodbye messages').setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand(s => s.setName('set').setDescription('Turn welcome messages on in a channel').addChannelOption(o => o.setName('channel').setDescription('Where').setRequired(true).addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
      .addStringOption(o => o.setName('message').setDescription('Use {user} {username} {server} {count}').setMaxLength(1500)).addBooleanOption(o => o.setName('embed').setDescription('Show it as a card with their avatar')))
    .addSubcommand(s => s.setName('goodbye').setDescription('Turn goodbye messages on in a channel').addChannelOption(o => o.setName('channel').setDescription('Where').setRequired(true).addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
      .addStringOption(o => o.setName('message').setDescription('Use {username} {server} {count}').setMaxLength(1500)))
    .addSubcommand(s => s.setName('dm').setDescription('Also DM new members').addStringOption(o => o.setName('message').setDescription('Empty = turn off').setMaxLength(1500)))
    .addSubcommand(s => s.setName('off').setDescription('Turn welcome or goodbye off').addStringOption(o => o.setName('which').setDescription('Which').setRequired(true).addChoices({ name: 'welcome', value: 'welcome' }, { name: 'goodbye', value: 'goodbye' })))
    .addSubcommand(s => s.setName('test').setDescription('Show the welcome message with you as the new member')), async i => {
    const sub = i.options.getSubcommand();
    if (sub === 'set' || sub === 'goodbye') {
      const k = sub === 'set' ? 'welcome' : 'goodbye';
      update(i.guild, s => { s[k].enabled = true; s[k].channel = i.options.getChannel('channel').id; const m = i.options.getString('message'); if (m) s[k].message = m; const e = i.options.getBoolean('embed'); if (e != null) s.welcome.embed = e; });
      return ok(i, `${k === 'welcome' ? 'Welcome' : 'Goodbye'} messages go to ${i.options.getChannel('channel')}.\nPreview: ${fill(settings(i.guild)[k].message, i.member)}`);
    }
    if (sub === 'dm') { const m = i.options.getString('message'); update(i.guild, s => { s.welcome.dm = !!m; s.welcome.dmMessage = m || ''; }); return ok(i, m ? 'New members get a DM too.' : 'Welcome DMs are off.'); }
    if (sub === 'off') { update(i.guild, s => { s[i.options.getString('which')].enabled = false; }); return ok(i, `${i.options.getString('which')} is off.`); }
    await greet(i.member, 'welcome'); ok(i, settings(i.guild).welcome.enabled ? 'Sent a test welcome.' : 'Welcome is off: use `/welcome set` first.', { ephemeral: true });
  });

  B.slash(new S().setName('autorole').setDescription('Roles everyone gets when they join').setDefaultMemberPermissions(P.ManageRoles)
    .addSubcommand(s => s.setName('add').setDescription('Add an auto role').addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true)).addBooleanOption(o => o.setName('bots').setDescription('For bots instead of people')))
    .addSubcommand(s => s.setName('remove').setDescription('Remove an auto role').addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true)))
    .addSubcommand(s => s.setName('list').setDescription('Show auto roles'))
    .addSubcommand(s => s.setName('restore').setDescription('Give people their old roles back when they rejoin').addBooleanOption(o => o.setName('on').setDescription('On or off').setRequired(true))), async i => {
    const sub = i.options.getSubcommand(), r = i.options.getRole('role');
    if (r && (r.managed || r.position >= i.guild.members.me.roles.highest.position)) return fail(i, 'I can\'t give that role (it\'s above mine or belongs to a bot).');
    if (sub === 'add') { const k = i.options.getBoolean('bots') ? 'botRoles' : 'autoroles'; update(i.guild, s => { s[k] = [...new Set([...s[k], r.id])]; }); return ok(i, `New ${k === 'botRoles' ? 'bots' : 'members'} get ${r}.`); }
    if (sub === 'remove') { update(i.guild, s => { s.autoroles = s.autoroles.filter(x => x !== r.id); s.botRoles = s.botRoles.filter(x => x !== r.id); }); return ok(i, `${r} is no longer an auto role.`); }
    if (sub === 'restore') { update(i.guild, s => { s.restoreRoles = i.options.getBoolean('on'); }); return ok(i, `Giving roles back on rejoin: **${i.options.getBoolean('on') ? 'on' : 'off'}**.`); }
    const s = settings(i.guild); say(i, `**People:** ${s.autoroles.map(x => `<@&${x}>`).join(' ') || '—'}\n**Bots:** ${s.botRoles.map(x => `<@&${x}>`).join(' ') || '—'}\n**Give roles back on rejoin:** ${s.restoreRoles ? 'on' : 'off'}`, { ephemeral: true });
  });

  B.slash(new S().setName('verify').setDescription('A "verify" button that gives a role').setDefaultMemberPermissions(P.ManageRoles)
    .addRoleOption(o => o.setName('role').setDescription('Role people get').setRequired(true))
    .addStringOption(o => o.setName('message').setDescription('Text above the button').setMaxLength(1500))
    .addRoleOption(o => o.setName('remove_role').setDescription('Role taken away when they verify (e.g. "unverified")')), async i => {
    const r = i.options.getRole('role'); if (r.position >= i.guild.members.me.roles.highest.position) return fail(i, 'That role is above mine.');
    update(i.guild, s => { s.verify.role = r.id; s.verify.removeRole = i.options.getRole('remove_role')?.id || null; });
    await i.channel.send({ embeds: [embed(i.options.getString('message') || 'press the button below to get access to the server 🧸', { title: '✅ verify', color: COLOR.pink })], components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('verify').setLabel('verify').setEmoji('🧸').setStyle(ButtonStyle.Success))] });
    ok(i, 'Verification button posted.', { ephemeral: true });
  });
  B.button('verify', async i => {
    const v = settings(i.guild).verify; if (!v.role) return fail(i, 'Verification isn\'t set up.');
    if (i.member.roles.cache.has(v.role)) return say(i, 'You\'re already verified 🧸', { ephemeral: true });
    await i.member.roles.add(v.role, 'verified');
    if (v.removeRole) await i.member.roles.remove(v.removeRole).catch(() => { });
    say(i, '✅ You\'re verified. Welcome in!', { ephemeral: true, color: COLOR.ok });
  });
}
