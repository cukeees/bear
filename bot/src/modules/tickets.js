// Tickets: a panel with a button → a private channel with the staff. Claim, add/remove people, close with a transcript.
import { SlashCommandBuilder as S, PermissionFlagsBits as P, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, AttachmentBuilder } from 'discord.js';
import { B } from '../bear.js';
import { db, settings, update } from '../db.js';
import { embed, ok, fail, say, COLOR, fill, ts, isMod } from '../util.js';
import { log } from '../log.js';

const closeRow = () => new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId('tk:claim').setLabel('claim').setEmoji('🙋').setStyle(ButtonStyle.Secondary),
  new ButtonBuilder().setCustomId('tk:close').setLabel('close').setEmoji('🔒').setStyle(ButtonStyle.Danger));

async function open(i, topic) {
  const s = settings(i.guild).tickets;
  const mine = db.get('SELECT channel FROM tickets WHERE guild = ? AND owner = ? AND closed = 0', i.guild.id, i.user.id);
  if (mine && i.guild.channels.cache.has(mine.channel)) return fail(i, `You already have a ticket open: <#${mine.channel}>`);
  const num = s.count + 1; update(i.guild, x => { x.tickets.count = num; });
  const overwrites = [{ id: i.guild.roles.everyone.id, deny: [P.ViewChannel] }, { id: i.user.id, allow: [P.ViewChannel, P.SendMessages, P.AttachFiles, P.ReadMessageHistory] }, { id: i.client.user.id, allow: [P.ViewChannel, P.SendMessages, P.ManageChannels, P.ReadMessageHistory] }];
  if (s.staffRole) overwrites.push({ id: s.staffRole, allow: [P.ViewChannel, P.SendMessages, P.AttachFiles, P.ReadMessageHistory] });
  const ch = await i.guild.channels.create({ name: `ticket-${String(num).padStart(4, '0')}`, type: ChannelType.GuildText, parent: s.category || null, permissionOverwrites: overwrites, topic: `Ticket by ${i.user.tag} (${i.user.id})${topic ? ' · ' + topic : ''}` });
  db.run('INSERT INTO tickets (channel, guild, owner, num, topic, opened) VALUES (?, ?, ?, ?, ?, ?)', ch.id, i.guild.id, i.user.id, num, topic || null, Date.now());
  await ch.send({ content: `${i.user}${s.staffRole ? ` <@&${s.staffRole}>` : ''}`, embeds: [embed(fill(s.welcome, i.member) + (topic ? `\n\n**Topic:** ${topic}` : ''), { title: `🎫 ticket #${num}`, color: COLOR.pink })], components: [closeRow()] });
  log.info(`[ticket] ${i.guild.name}: #${num} opened by ${i.user.tag}`);
  return say(i, `🎫 Your ticket: ${ch}`, { ephemeral: true, color: COLOR.ok });
}
async function transcript(ch) {
  let all = [], before;
  for (let k = 0; k < 20; k++) { const b = await ch.messages.fetch({ limit: 100, ...(before ? { before } : {}) }); if (!b.size) break; all.push(...b.values()); before = b.last().id; }
  return all.reverse().map(m => `[${new Date(m.createdTimestamp).toLocaleString('en-GB')}] ${m.author.tag}: ${m.content}${m.embeds.length ? ' [embed: ' + (m.embeds[0].title || m.embeds[0].description || '').slice(0, 200) + ']' : ''}${m.attachments.size ? ' [files: ' + m.attachments.map(a => a.url).join(' ') + ']' : ''}`).join('\n');
}
async function close(i, reason) {
  const t = db.get('SELECT * FROM tickets WHERE channel = ? AND closed = 0', i.channel.id); if (!t) return fail(i, 'This isn\'t an open ticket.');
  if (t.owner !== i.user.id && !isMod(i.member, P.ManageChannels) && !i.member.roles.cache.has(settings(i.guild).tickets.staffRole)) return fail(i, 'Only staff or the person who opened it can close it.');
  await say(i, `🔒 Closing in 5 seconds…${reason ? `\nReason: ${reason}` : ''}`, { color: COLOR.warn });
  const text = await transcript(i.channel);
  const file = () => new AttachmentBuilder(Buffer.from(text || '(empty)'), { name: `ticket-${t.num}.txt` });
  db.run('UPDATE tickets SET closed = ? WHERE channel = ?', Date.now(), i.channel.id);
  const s = settings(i.guild).tickets, logCh = i.guild.channels.cache.get(s.logChannel);
  const card = embed(`🎫 **Ticket #${t.num}** closed by ${i.user}\n**Opened by:** <@${t.owner}> ${ts(t.opened)}${t.claimed ? `\n**Claimed by:** <@${t.claimed}>` : ''}${reason ? `\n**Reason:** ${reason}` : ''}`, { color: COLOR.info, time: true });
  if (logCh?.isTextBased()) await logCh.send({ embeds: [card], files: [file()] }).catch(() => { });
  const owner = await i.client.users.fetch(t.owner).catch(() => null);
  if (owner) await owner.send({ embeds: [embed(`Your ticket in **${i.guild.name}** was closed.${reason ? `\nReason: ${reason}` : ''} Here's a copy of the conversation.`)], files: [file()] }).catch(() => { });
  setTimeout(() => i.channel.delete('ticket closed').catch(() => { }), 5000);
}

export const postTicketPanel = (ch, text) => ch.send({ embeds: [embed(text || 'need help? press the button and a private channel opens with the team 🧸', { title: '🎫 support', color: COLOR.pink })], components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('tk:open').setLabel('open a ticket').setEmoji('🎫').setStyle(ButtonStyle.Primary))] });
export function register() {
  B.slash(new S().setName('ticket').setDescription('Support tickets')
    .addSubcommand(s => s.setName('panel').setDescription('Post a "open a ticket" panel here (staff)').addStringOption(o => o.setName('text').setDescription('Text on the panel').setMaxLength(1500)))
    .addSubcommand(s => s.setName('setup').setDescription('Where tickets go and who answers (staff)').addRoleOption(o => o.setName('staff').setDescription('Staff role'))
      .addChannelOption(o => o.setName('category').setDescription('Category for new tickets').addChannelTypes(ChannelType.GuildCategory))
      .addChannelOption(o => o.setName('log').setDescription('Channel for transcripts').addChannelTypes(ChannelType.GuildText)).addStringOption(o => o.setName('welcome').setDescription('First message in a ticket ({user})').setMaxLength(1000)))
    .addSubcommand(s => s.setName('open').setDescription('Open a ticket').addStringOption(o => o.setName('topic').setDescription('What it\'s about').setMaxLength(200)))
    .addSubcommand(s => s.setName('close').setDescription('Close this ticket').addStringOption(o => o.setName('reason').setDescription('Why').setMaxLength(500)))
    .addSubcommand(s => s.setName('add').setDescription('Add someone to this ticket').addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)))
    .addSubcommand(s => s.setName('remove').setDescription('Remove someone from this ticket').addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)))
    .addSubcommand(s => s.setName('rename').setDescription('Rename this ticket').addStringOption(o => o.setName('name').setDescription('New name').setRequired(true).setMaxLength(90))), async i => {
    const sub = i.options.getSubcommand(), staff = isMod(i.member, P.ManageChannels);
    if ((sub === 'panel' || sub === 'setup') && !staff) return fail(i, 'Staff only.');
    if (sub === 'setup') {
      update(i.guild, s => { const st = i.options.getRole('staff'), c = i.options.getChannel('category'), l = i.options.getChannel('log'), w = i.options.getString('welcome'); if (st) s.tickets.staffRole = st.id; if (c) s.tickets.category = c.id; if (l) s.tickets.logChannel = l.id; if (w) s.tickets.welcome = w; });
      const t = settings(i.guild).tickets; return ok(i, `Staff: ${t.staffRole ? `<@&${t.staffRole}>` : '—'} · category: ${t.category ? `<#${t.category}>` : '—'} · transcripts: ${t.logChannel ? `<#${t.logChannel}>` : '—'}`);
    }
    if (sub === 'panel') {
      await postTicketPanel(i.channel, i.options.getString('text'));
      return ok(i, 'Ticket panel posted.', { ephemeral: true });
    }
    if (sub === 'open') return open(i, i.options.getString('topic'));
    if (sub === 'close') return close(i, i.options.getString('reason'));
    const t = db.get('SELECT * FROM tickets WHERE channel = ? AND closed = 0', i.channel.id); if (!t) return fail(i, 'Use this inside a ticket.');
    if (!staff && t.owner !== i.user.id) return fail(i, 'Staff only.');
    if (sub === 'add') { await i.channel.permissionOverwrites.edit(i.options.getUser('user').id, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true, AttachFiles: true }); return ok(i, `Added ${i.options.getUser('user')}.`); }
    if (sub === 'remove') { await i.channel.permissionOverwrites.delete(i.options.getUser('user').id); return ok(i, `Removed ${i.options.getUser('user')}.`); }
    if (sub === 'rename') { await i.channel.setName(i.options.getString('name')); return ok(i, 'Renamed.'); }
  });
  B.button('tk', async (i, what) => {
    if (what === 'open') {
      return i.showModal(new ModalBuilder().setCustomId('tk:open').setTitle('open a ticket').addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('topic').setLabel('what do you need help with?').setStyle(TextInputStyle.Paragraph).setMaxLength(500).setRequired(false))));
    }
    if (what === 'close') return close(i);
    if (what === 'claim') {
      const s = settings(i.guild).tickets;
      if (!isMod(i.member, P.ManageChannels) && !i.member.roles.cache.has(s.staffRole)) return fail(i, 'Only staff can claim tickets.');
      db.run('UPDATE tickets SET claimed = ? WHERE channel = ?', i.user.id, i.channel.id);
      return say(i, `🙋 ${i.user} is taking care of this ticket.`, { color: COLOR.ok });
    }
  });
  B.modal('tk', async i => open(i, i.fields.getTextInputValue('topic')));
}
