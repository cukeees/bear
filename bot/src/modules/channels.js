// Channel helpers: tags, auto-responders, sticky messages, join-to-create voice rooms, counting, and channel rules
// (auto-threads, auto-publish in announcement channels, media-only channels, auto-reactions).
import { SlashCommandBuilder as S, PermissionFlagsBits as P, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle } from 'discord.js';
import { B } from '../bear.js';
import { db, settings, update } from '../db.js';
import { isSign } from './server.js';
import { embed, ok, fail, say, cut, fill, COLOR, isMod } from '../util.js';

const stickyBusy = new Set();
const roomRows = () => [new ActionRowBuilder().addComponents([['lock', '🔒', 'lock'], ['hide', '🙈', 'hide'], ['name', '✏️', 'rename'], ['limit', '👥', 'limit'], ['claim', '👑', 'claim']].map(([id, e, l]) => new ButtonBuilder().setCustomId('room:' + id).setEmoji(e).setLabel(l).setStyle(ButtonStyle.Secondary)))];

export function register() {
  /* tags */
  B.slash(new S().setName('tag').setDescription('Saved replies anyone can post')
    .addSubcommand(s => s.setName('show').setDescription('Post a tag').addStringOption(o => o.setName('name').setDescription('Tag').setRequired(true).setAutocomplete(true)).addUserOption(o => o.setName('for').setDescription('Mention someone')))
    .addSubcommand(s => s.setName('create').setDescription('Make a tag (staff)').addStringOption(o => o.setName('name').setDescription('Name').setRequired(true).setMaxLength(40)).addStringOption(o => o.setName('text').setDescription('Text (\\n = new line)').setRequired(true).setMaxLength(2000)))
    .addSubcommand(s => s.setName('delete').setDescription('Delete a tag (staff)').addStringOption(o => o.setName('name').setDescription('Tag').setRequired(true).setAutocomplete(true)))
    .addSubcommand(s => s.setName('list').setDescription('All tags')), async i => {
    const sub = i.options.getSubcommand(), name = i.options.getString('name')?.toLowerCase().trim();
    if ((sub === 'create' || sub === 'delete') && !isMod(i.member, P.ManageMessages)) return fail(i, 'Staff only.');
    if (sub === 'create') { db.run('INSERT INTO tags (guild, name, content, author) VALUES (?, ?, ?, ?) ON CONFLICT (guild, name) DO UPDATE SET content = excluded.content', i.guild.id, name, i.options.getString('text').replace(/\\n/g, '\n'), i.user.id); return ok(i, `Tag **${name}** saved.`); }
    if (sub === 'delete') { const r = db.run('DELETE FROM tags WHERE guild = ? AND name = ?', i.guild.id, name); return r.changes ? ok(i, 'Deleted.') : fail(i, 'No such tag.'); }
    if (sub === 'list') return say(i, db.all('SELECT name, uses FROM tags WHERE guild = ? ORDER BY name', i.guild.id).map(t => `\`${t.name}\` (${t.uses})`).join(' ') || 'No tags yet.');
    const t = db.get('SELECT * FROM tags WHERE guild = ? AND name = ?', i.guild.id, name); if (!t) return fail(i, 'No such tag.');
    db.run('UPDATE tags SET uses = uses + 1 WHERE guild = ? AND name = ?', i.guild.id, name);
    const u = i.options.getUser('for'); i.reply({ content: `${u ? `${u} ` : ''}${t.content}`, allowedMentions: { users: u ? [u.id] : [] } });
  }, { auto: i => db.all('SELECT name FROM tags WHERE guild = ? AND name LIKE ? ORDER BY uses DESC LIMIT 25', i.guild.id, `%${i.options.getFocused()}%`).map(t => t.name) });

  /* auto-responders */
  B.slash(new S().setName('autoresponder').setDescription('Bear replies when someone says a word').setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand(s => s.setName('add').setDescription('Add one').addStringOption(o => o.setName('trigger').setDescription('Word or phrase').setRequired(true).setMaxLength(100)).addStringOption(o => o.setName('reply').setDescription('Reply ({user} works; react:🍪 to react instead)').setRequired(true).setMaxLength(1500))
      .addStringOption(o => o.setName('match').setDescription('How to match').addChoices({ name: 'contains', value: 'contains' }, { name: 'exact message', value: 'exact' }, { name: 'starts with', value: 'starts' }, { name: 'whole word', value: 'word' })))
    .addSubcommand(s => s.setName('list').setDescription('All of them'))
    .addSubcommand(s => s.setName('delete').setDescription('Delete one').addIntegerOption(o => o.setName('id').setDescription('Id from the list').setRequired(true))), async i => {
    const sub = i.options.getSubcommand();
    if (sub === 'add') { db.run('INSERT INTO responders (guild, trig, reply, mode) VALUES (?, ?, ?, ?)', i.guild.id, i.options.getString('trigger').toLowerCase(), i.options.getString('reply'), i.options.getString('match') || 'contains'); return ok(i, 'Auto-responder added.'); }
    if (sub === 'delete') { const r = db.run('DELETE FROM responders WHERE guild = ? AND id = ?', i.guild.id, i.options.getInteger('id')); return r.changes ? ok(i, 'Deleted.') : fail(i, 'Not found.'); }
    say(i, db.all('SELECT * FROM responders WHERE guild = ?', i.guild.id).map(r => `\`${r.id}\` [${r.mode}] **${cut(r.trig, 40)}** → ${cut(r.reply, 80)}`).join('\n') || 'None yet.', { ephemeral: true });
  });

  /* sticky messages */
  B.slash(new S().setName('sticky').setDescription('A message that always stays at the bottom of a channel').setDefaultMemberPermissions(P.ManageMessages)
    .addSubcommand(s => s.setName('set').setDescription('Stick a message here').addStringOption(o => o.setName('text').setDescription('Text (\\n = new line)').setRequired(true).setMaxLength(1800)))
    .addSubcommand(s => s.setName('remove').setDescription('Remove the sticky message here')), async i => {
    if (i.options.getSubcommand() === 'remove') { const r = db.get('SELECT * FROM sticky WHERE channel = ?', i.channelId); if (r?.last) i.channel.messages.delete(r.last).catch(() => { }); db.run('DELETE FROM sticky WHERE channel = ?', i.channelId); return ok(i, 'Sticky removed.', { ephemeral: true }); }
    const text = i.options.getString('text').replace(/\\n/g, '\n');
    const m = await i.channel.send({ embeds: [embed(text, { color: COLOR.brown, footer: '📌 sticky' })] });
    db.run('INSERT INTO sticky (channel, guild, content, last) VALUES (?, ?, ?, ?) ON CONFLICT (channel) DO UPDATE SET content = excluded.content, last = excluded.last', i.channelId, i.guild.id, text, m.id);
    ok(i, 'Stuck 📌', { ephemeral: true });
  });

  /* join-to-create voice rooms */
  B.slash(new S().setName('tempvoice').setDescription('Join-to-create voice rooms').setDefaultMemberPermissions(P.ManageChannels)
    .addSubcommand(s => s.setName('setup').setDescription('Make the "join to create" channel').addChannelOption(o => o.setName('category').setDescription('Category for the rooms').addChannelTypes(ChannelType.GuildCategory)).addStringOption(o => o.setName('name').setDescription('Room name ({username})').setMaxLength(80)))
    .addSubcommand(s => s.setName('off').setDescription('Turn it off')), async i => {
    if (i.options.getSubcommand() === 'off') { const s = settings(i.guild).tempvoice; i.guild.channels.cache.get(s.hub)?.delete().catch(() => { }); update(i.guild, x => { x.tempvoice.hub = null; }); return ok(i, 'Join-to-create is off.'); }
    const cat = i.options.getChannel('category');
    const hub = await i.guild.channels.create({ name: '➕ join to create', type: ChannelType.GuildVoice, parent: cat?.id || null });
    update(i.guild, s => { s.tempvoice.hub = hub.id; s.tempvoice.category = cat?.id || null; const n = i.options.getString('name'); if (n) s.tempvoice.name = n; });
    ok(i, `Done: joining ${hub} makes a room. Its owner gets buttons to lock, hide, rename and limit it.`);
  });
  B.on('voiceStateUpdate', async (a, b) => {
    const g = b.guild, s = settings(g).tempvoice;
    if (s.hub && b.channelId === s.hub && b.member && !b.member.user.bot) {
      const room = await g.channels.create({ name: fill(s.name, b.member).slice(0, 100), type: ChannelType.GuildVoice, parent: s.category || b.channel.parentId, bitrate: Math.min(g.maximumBitrate, 96000),
        permissionOverwrites: [{ id: b.member.id, allow: [P.ManageChannels, P.MoveMembers, P.MuteMembers, P.Connect, P.ManageRoles] }] }).catch(() => null);
      if (room) { db.run('INSERT INTO tempvc (channel, guild, owner) VALUES (?, ?, ?)', room.id, g.id, b.member.id); await b.setChannel(room).catch(() => { }); if (s.panel) await room.send({ content: `${b.member}`, embeds: [embed('this room is yours. it disappears when everyone has left 🧸', { title: '🔊 your room' })], components: roomRows(), allowedMentions: { users: [b.member.id] } }).catch(() => { }); }
    }
    if (a.channelId && a.channelId !== b.channelId) {
      const t = db.get('SELECT * FROM tempvc WHERE channel = ?', a.channelId);
      if (t && a.channel && a.channel.members.filter(m => !m.user.bot).size === 0) { db.run('DELETE FROM tempvc WHERE channel = ?', a.channelId); await a.channel.delete('empty voice room').catch(() => { }); }
    }
  });

  B.button('room', async (i, act) => {
    const t = db.get('SELECT * FROM tempvc WHERE channel = ?', i.channelId), ch = i.channel; if (!t) return fail(i, 'This isn\'t a bear room.');
    if (act === 'claim') {
      if (t.owner === i.user.id) return fail(i, 'It\'s already your room.'); if (ch.members.has(t.owner)) return fail(i, 'The owner is still here.'); if (!ch.members.has(i.user.id)) return fail(i, 'Join the room first.');
      await i.deferReply();
      await ch.permissionOverwrites.delete(t.owner).catch(() => { }); await ch.permissionOverwrites.edit(i.user.id, { ManageChannels: true, MoveMembers: true, MuteMembers: true, Connect: true, ViewChannel: true });
      db.run('UPDATE tempvc SET owner = ? WHERE channel = ?', i.user.id, ch.id); return ok(i, `${i.user} owns this room now.`);
    }
    if (t.owner !== i.user.id && !isMod(i.member, P.ManageChannels)) return fail(i, 'Only the owner of this room can do that.');
    if (act === 'name' || act === 'limit') return i.showModal(new ModalBuilder().setCustomId('room:' + act).setTitle(act === 'name' ? 'rename the room' : 'how many people fit').addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('v').setLabel(act === 'name' ? 'new name' : '0 = no limit, up to 99').setStyle(TextInputStyle.Short).setMaxLength(act === 'name' ? 90 : 2).setRequired(true))));
    const k = act === 'lock' ? 'Connect' : 'ViewChannel', all = i.guild.roles.everyone, off = ch.permissionOverwrites.cache.get(all.id)?.deny.has(P[k]);
    await i.deferReply(); await ch.permissionOverwrites.edit(t.owner, { [k]: true }); await ch.permissionOverwrites.edit(i.client.user.id, { [k]: true, ManageChannels: true }).catch(() => { }); await ch.permissionOverwrites.edit(all, { [k]: off ? null : false });
    ok(i, act === 'lock' ? off ? '🔓 Everyone can join again.' : '🔒 Locked: nobody new can join.' : off ? '👀 Everyone can see the room again.' : '🙈 Hidden: only people inside see it.');
  });
  B.modal('room', async (i, act) => {
    const t = db.get('SELECT * FROM tempvc WHERE channel = ?', i.channelId); if (!t || t.owner !== i.user.id && !isMod(i.member, P.ManageChannels)) return fail(i, 'Only the owner of this room can do that.');
    const v = i.fields.getTextInputValue('v').trim();
    if (act === 'limit') { const n = parseInt(v, 10); if (!(n >= 0 && n <= 99)) return fail(i, 'Give a number from 0 to 99.'); await i.channel.setUserLimit(n); return ok(i, n ? `Up to ${n} people.` : 'No limit.'); }
    await i.deferReply(); // Discord allows two renames in 10 minutes and makes the third one wait
    const done = await Promise.race([i.channel.setName(v).then(() => true), new Promise(r => setTimeout(r, 6000, false))]); ok(i, done ? `Renamed to **${cut(v, 90)}**.` : 'Discord only allows two renames every 10 minutes. It will change by itself in a few minutes.');
  });

  /* counting */
  B.slash(new S().setName('counting').setDescription('A channel where people count up together').setDefaultMemberPermissions(P.ManageChannels)
    .addChannelOption(o => o.setName('channel').setDescription('Channel (empty = off)').addChannelTypes(ChannelType.GuildText)), async i => {
    const c = i.options.getChannel('channel'); update(i.guild, s => { s.counting.channel = c?.id || null; s.counting.current = 0; s.counting.lastUser = null; });
    if (c) await c.send({ embeds: [embed('count up from **1**. one number per person in a row. mess it up and we start over 🧸')] }).catch(() => { });
    ok(i, c ? `Counting in ${c}.` : 'Counting is off.');
  });

  /* channel rules */
  B.slash(new S().setName('channelrules').setDescription('Automatic things in a channel').setDefaultMemberPermissions(P.ManageChannels)
    .addSubcommand(s => s.setName('autothread').setDescription('A thread on every message (good for feedback/showcase)').addChannelOption(o => o.setName('channel').setDescription('Channel').setRequired(true).addChannelTypes(ChannelType.GuildText)))
    .addSubcommand(s => s.setName('autopublish').setDescription('Publish every message in an announcement channel').addChannelOption(o => o.setName('channel').setDescription('Channel').setRequired(true).addChannelTypes(ChannelType.GuildAnnouncement)))
    .addSubcommand(s => s.setName('mediaonly').setDescription('Only files, images and links allowed').addChannelOption(o => o.setName('channel').setDescription('Channel').setRequired(true).addChannelTypes(ChannelType.GuildText)))
    .addSubcommand(s => s.setName('autoreact').setDescription('React to every message with emojis').addChannelOption(o => o.setName('channel').setDescription('Channel').setRequired(true).addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)).addStringOption(o => o.setName('emojis').setDescription('Emojis separated by spaces (empty = off)')))
    .addSubcommand(s => s.setName('show').setDescription('What\'s on')), async i => {
    const sub = i.options.getSubcommand(), c = i.options.getChannel('channel');
    const flip = k => { let on; update(i.guild, s => { on = !s[k].includes(c.id); s[k] = on ? [...s[k], c.id] : s[k].filter(x => x !== c.id); }); return on; };
    if (sub === 'autothread') return ok(i, `Auto-threads in ${c}: **${flip('autoThread') ? 'on' : 'off'}**.`);
    if (sub === 'autopublish') return ok(i, `Auto-publish in ${c}: **${flip('autoPublish') ? 'on' : 'off'}**.`);
    if (sub === 'mediaonly') return ok(i, `Media-only in ${c}: **${flip('mediaOnly') ? 'on' : 'off'}**.`);
    if (sub === 'autoreact') { const e = (i.options.getString('emojis') || '').split(/\s+/).filter(Boolean).slice(0, 5); update(i.guild, s => { if (e.length) s.autoReact[c.id] = e; else delete s.autoReact[c.id]; }); return ok(i, e.length ? `${c} gets ${e.join(' ')} on every message.` : `Auto-react off in ${c}.`); }
    const s = settings(i.guild), l = a => a.map(x => `<#${x}>`).join(' ') || '—';
    say(i, `**auto-threads:** ${l(s.autoThread)}\n**auto-publish:** ${l(s.autoPublish)}\n**media-only:** ${l(s.mediaOnly)}\n**auto-react:** ${Object.entries(s.autoReact).map(([k, v]) => `<#${k}> ${v.join('')}`).join(' ') || '—'}`, { ephemeral: true });
  });

  /* what happens on every message */
  B.on('messageCreate', async m => {
    if (!m.guild) return;
    const s = settings(m.guild);
    if (!m.author.bot) {
      // counting
      if (s.counting.channel === m.channelId) {
        const n = Number(m.content.trim().split(/\s/)[0]);
        if (!Number.isInteger(n) || n !== s.counting.current + 1 || m.author.id === s.counting.lastUser) {
          const was = s.counting.current;
          update(m.guild, x => { x.counting.best = Math.max(x.counting.best, was); x.counting.current = 0; x.counting.lastUser = null; });
          if (was > 0) { await m.react('❌').catch(() => { }); await m.channel.send(`${m.author} ruined it at **${was}** 💔 ${m.author.id === s.counting.lastUser ? '(you can\'t count twice in a row)' : `the next number was **${was + 1}**`}. start again from **1** · best: ${Math.max(s.counting.best, was)}`).catch(() => { }); }
          else if (Number.isInteger(n) || m.content) await m.delete().catch(() => { });
        } else { update(m.guild, x => { x.counting.current = n; x.counting.lastUser = m.author.id; }); await m.react(n % 100 === 0 ? '💯' : '✅').catch(() => { }); }
        return;
      }
      if (s.mediaOnly.includes(m.channelId) && !m.attachments.size && !/https?:\/\//.test(m.content) && !isMod(m.member, P.ManageMessages)) { await m.delete().catch(() => { }); return; }
      if (s.autoThread.includes(m.channelId)) await m.startThread({ name: cut(m.content.replace(/\n/g, ' ') || `${m.author.username}'s post`, 90) }).catch(() => { });
      // auto-responders
      const low = m.content.toLowerCase();
      for (const r of db.all('SELECT * FROM responders WHERE guild = ?', m.guild.id)) {
        const hit = r.mode === 'exact' ? low.trim() === r.trig : r.mode === 'starts' ? low.startsWith(r.trig) : r.mode === 'word' ? new RegExp(`(^|\\W)${r.trig.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\W|$)`).test(low) : low.includes(r.trig);
        if (!hit) continue;
        if (r.reply.startsWith('react:')) await m.react(r.reply.slice(6).trim()).catch(() => { });
        else await m.reply({ content: fill(r.reply, m.member), allowedMentions: { repliedUser: false, users: [m.author.id] } }).catch(() => { });
        break;
      }
    }
    if (s.autoPublish.includes(m.channelId) && m.crosspostable) await m.crosspost().catch(() => { });
    if (s.autoReact[m.channelId] && !(m.author.id === m.client.user.id && isSign(m))) for (const e of s.autoReact[m.channelId]) await m.react(e).catch(() => { });
    // sticky: repost at the bottom (at most once every 5 seconds per channel)
    const st = db.get('SELECT * FROM sticky WHERE channel = ?', m.channelId);
    if (st && m.id !== st.last && !(m.author.id === m.client.user.id && m.embeds[0]?.footer?.text === '📌 sticky') && !stickyBusy.has(m.channelId)) {
      stickyBusy.add(m.channelId);
      setTimeout(async () => {
        stickyBusy.delete(m.channelId);
        const now = db.get('SELECT * FROM sticky WHERE channel = ?', m.channelId); if (!now) return;
        if (now.last) await m.channel.messages.delete(now.last).catch(() => { });
        const nm = await m.channel.send({ embeds: [embed(now.content, { color: COLOR.brown, footer: '📌 sticky' })] }).catch(() => null);
        if (nm) db.run('UPDATE sticky SET last = ? WHERE channel = ?', nm.id, m.channelId);
      }, 5000);
    }
  });
}
