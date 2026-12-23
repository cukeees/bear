// /config: an overview of everything bear does in this server, staff roles, warning punishments, one-click setup.
import { SlashCommandBuilder as S, PermissionFlagsBits as P, ChannelType, AttachmentBuilder } from 'discord.js';
import { B } from '../bear.js';
import { settings, update, resetSettings } from '../db.js';
import { config } from '../config.js';
import { addCounter, dropCounters } from './extras.js';
import { backup, restore } from '../web.js';
import { embed, ok, fail, say, COLOR } from '../util.js';

const ch = id => id ? `<#${id}>` : '—';
export function register() {
  B.slash(new S().setName('config').setDescription('bear\'s settings for this server').setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand(s => s.setName('show').setDescription('Everything at a glance'))
    .addSubcommand(s => s.setName('quicksetup').setDescription('Make a private log channel and turn on sensible protection in one go'))
    .addSubcommand(s => s.setName('modrole').setDescription('Roles that count as staff for bear').addRoleOption(o => o.setName('role').setDescription('Role (run again to remove)').setRequired(true)))
    .addSubcommand(s => s.setName('warnings').setDescription('What happens automatically at N warnings').addIntegerOption(o => o.setName('count').setDescription('Number of warnings').setRequired(true).setMinValue(1).setMaxValue(50))
      .addStringOption(o => o.setName('action').setDescription('What happens').setRequired(true).addChoices({ name: 'nothing', value: 'none' }, { name: 'timeout 10 min', value: 'timeout:10' }, { name: 'timeout 1 hour', value: 'timeout:60' }, { name: 'timeout 1 day', value: 'timeout:1440' }, { name: 'kick', value: 'kick' }, { name: 'ban', value: 'ban' })))
    .addSubcommand(s => s.setName('dm').setDescription('DM people when they\'re warned/kicked/banned').addBooleanOption(o => o.setName('on').setDescription('On').setRequired(true)))
    .addSubcommand(s => s.setName('counter').setDescription('A channel that shows a number, e.g. 👥 members: {members}').addStringOption(o => o.setName('text').setDescription('{members} {people} {bots} {boosts} {roles} {channels} {voice}').setRequired(true).setMaxLength(90)))
    .addSubcommand(s => s.setName('counters-off').setDescription('Remove all counter channels'))
    .addSubcommand(s => s.setName('backup').setDescription('Save all of bear\'s settings here as a file'))
    .addSubcommand(s => s.setName('restore').setDescription('Load settings from a backup file').addAttachmentOption(o => o.setName('file').setDescription('The file from /config backup').setRequired(true)))
    .addSubcommand(s => s.setName('reset').setDescription('Reset ALL of bear\'s settings here').addStringOption(o => o.setName('confirm').setDescription('Type RESET').setRequired(true))), async i => {
    const sub = i.options.getSubcommand();
    if (sub === 'modrole') { const r = i.options.getRole('role'); let on; update(i.guild, s => { on = !s.modRoles.includes(r.id); s.modRoles = on ? [...s.modRoles, r.id] : s.modRoles.filter(x => x !== r.id); }); return ok(i, `${r} ${on ? 'is now' : 'is no longer'} a staff role for bear.`); }
    if (sub === 'warnings') { const n = String(i.options.getInteger('count')), a = i.options.getString('action'); update(i.guild, s => { if (a === 'none') delete s.warnActions[n]; else s.warnActions[n] = a; }); return ok(i, `At ${n} warnings: **${a}**.`); }
    if (sub === 'dm') { update(i.guild, s => { s.dmOnAction = i.options.getBoolean('on'); }); return ok(i, `DMs on moderation: **${i.options.getBoolean('on') ? 'on' : 'off'}**.`); }
    if (sub === 'reset') { if (i.options.getString('confirm') !== 'RESET') return fail(i, 'Type `RESET` to confirm.'); resetSettings(i.guild); return ok(i, 'All settings are back to the defaults.'); }
    if (sub.startsWith('counter') && !i.member.permissions.has(P.ManageChannels)) return fail(i, 'You need the Manage Channels permission for that.');
    if (sub === 'counter') { try { return ok(i, `Made ${await addCounter(i.guild, i.options.getString('text'))}. It updates every 10 minutes.`); } catch (e) { return fail(i, e.message); } }
    if (sub === 'counters-off') return ok(i, `Removed ${await dropCounters(i.guild)} counter channel(s).`);
    if (sub === 'backup') return i.reply({ content: 'Keep this file. `/config restore` or the dashboard loads it again 🧸', files: [new AttachmentBuilder(Buffer.from(JSON.stringify(backup(i.guild), null, 1)), { name: `bear-${i.guild.id}-${new Date().toISOString().slice(0, 10)}.json` })], flags: 64 });
    if (sub === 'restore') {
      const f = i.options.getAttachment('file'); if (f.size > 600e3) return fail(i, 'That file is too big for a backup.');
      await i.deferReply({ flags: 64 });
      try { return ok(i, restore(i.guild, i.member, JSON.parse(await (await fetch(f.url)).text()))); } catch (e) { return fail(i, e instanceof SyntaxError ? 'That isn\'t a backup file.' : e.message); }
    }
    if (sub === 'quicksetup') {
      await i.deferReply();
      const s = settings(i.guild);
      let logs = s.logChannel && i.guild.channels.cache.get(s.logChannel);
      if (!logs) logs = await i.guild.channels.create({ name: 'bear-logs', type: ChannelType.GuildText, topic: 'everything bear sees 🧸', permissionOverwrites: [{ id: i.guild.roles.everyone.id, deny: [P.ViewChannel] }, { id: i.client.user.id, allow: [P.ViewChannel, P.SendMessages, P.EmbedLinks, P.AttachFiles] }] });
      update(i.guild, x => { x.logChannel = logs.id; x.automod.enabled = true; x.automod.invites = true; x.automod.massPing = true; x.automod.spamCount = 6; x.automod.duplicates = true; x.automod.mentions = 5; x.automod.raid = true; x.levels.enabled = true; });
      return ok(i, `Done 🧸\n• logs go to ${logs} (only staff and bear can see it)\n• automod: invites, spam, repeats, mass mentions, @everyone and raid protection are on (\`/automod show\`)\n• levels are on\n\nNext ideas: \`/welcome set\`, \`/verify\`, \`/rolepanel create\`, \`/ticket panel\`, \`/brew setup\`. Or do it all in the dashboard: ${config.dashboardUrl}`);
    }
    const s = settings(i.guild), on = v => v ? '🟢' : '⚫';
    say(i, embed(null, { title: `🧸 bear in ${i.guild.name}`, color: COLOR.pink, fields: [
      { name: 'logs', value: `${ch(s.logChannel)} · cases ${s.modLogChannel ? ch(s.modLogChannel) : 'same'}`, inline: true },
      { name: 'staff roles', value: s.modRoles.map(r => `<@&${r}>`).join(' ') || 'Manage/Moderate perms', inline: true },
      { name: 'warnings', value: Object.entries(s.warnActions).map(([n, a]) => `${n} → ${a}`).join(' · ') || '—', inline: true },
      { name: 'automod', value: `${on(s.automod.enabled)} action ${s.automod.action} · join gate ${on(s.joinGate.enabled)}`, inline: true },
      { name: 'welcome', value: `${on(s.welcome.enabled)} ${ch(s.welcome.channel)} · goodbye ${on(s.goodbye.enabled)}`, inline: true },
      { name: 'auto roles', value: s.autoroles.map(r => `<@&${r}>`).join(' ') || '—', inline: true },
      { name: 'verify', value: s.verify.role ? `<@&${s.verify.role}> · captcha ${on(s.verify.captcha)}` : '—', inline: true },
      { name: 'levels', value: `${on(s.levels.enabled)} ×${s.levels.multiplier} · ${Object.keys(s.levels.rewards).length} rewards`, inline: true },
      { name: 'economy', value: `${on(s.economy.enabled)} ${s.economy.currency}`, inline: true },
      { name: 'tickets', value: `staff ${s.tickets.staffRole ? `<@&${s.tickets.staffRole}>` : '—'} · ${s.tickets.count} made`, inline: true },
      { name: 'starboard', value: s.starboard.channel ? `${ch(s.starboard.channel)} ${s.starboard.threshold}${s.starboard.emoji}` : '—', inline: true },
      { name: 'suggestions', value: ch(s.suggestions.channel), inline: true },
      { name: 'join-to-create', value: ch(s.tempvoice.hub), inline: true }, { name: 'counting', value: ch(s.counting.channel), inline: true },
      { name: 'birthdays', value: ch(s.birthdays.channel), inline: true },
      { name: 'music', value: `stay ${on(s.music.stay)} · DJ ${s.music.djRole ? `<@&${s.music.djRole}>` : 'everyone'} · ${s.music.volume}%`, inline: true },
      { name: 'Brew', value: `updates ${ch(s.brew.announceChannel)} · reports ${ch(s.brew.reportsChannel)}`, inline: true },
      { name: 'dashboard', value: `[bear.cukees.com](${config.dashboardUrl}) · \`/dashboard\``, inline: true },
    ] }), { ephemeral: true });
  });
}
