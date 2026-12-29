// Community: giveaways, suggestions, starboard, reminders, birthdays, scheduled messages.
import { birthdayCard, boxed, nameOf } from '../cards.js';
import { SlashCommandBuilder as S, PermissionFlagsBits as P, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import crypto from 'node:crypto';
import { B } from '../bear.js';
import { isOwner } from '../config.js';
import { db, settings, update, J } from '../db.js';
import { levelHere } from './levels.js';
import { embed, ok, fail, say, parseTime, dur, ts, cut, COLOR, isMod } from '../util.js';

/* ---------------- giveaways ---------------- */
const gwRow = (n, ended) => new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('gw:join').setLabel(ended ? 'ended' : `enter · ${n}`).setEmoji('🎉').setStyle(ButtonStyle.Primary).setDisabled(!!ended));
const gwCard = g => embed(`**${g.prize}**\n\n${g.ended ? `winner${g.winners > 1 ? 's' : ''}: ${J(g.picked, []).map(u => `<@${u}>`).join(', ') || 'nobody entered'}` : `ends ${ts(g.ends)} (${ts(g.ends, 'f')})`}\nhosted by <@${g.host}> · ${g.winners} winner${g.winners > 1 ? 's' : ''}${g.role ? `\nonly for <@&${g.role}>` : ''}${g.level ? `\nonly from **level ${g.level}** up` : ''}`, { title: '🎉 giveaway', color: g.ended ? COLOR.info : COLOR.pink });
export async function startGiveaway(ch, { host, prize, winners = 1, ms, role = null, level = 0 }) {
  const g = { guild: ch.guild.id, channel: ch.id, host, prize, winners, ends: Date.now() + ms, role, level: Math.max(0, Math.min(500, Math.floor(+level) || 0)), entrants: '[]', ended: 0 };
  const m = await ch.send({ embeds: [gwCard(g)], components: [gwRow(0)] });
  db.run('INSERT INTO giveaways (message, guild, channel, host, prize, winners, ends, role, level) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', m.id, g.guild, g.channel, g.host, g.prize, g.winners, g.ends, g.role, g.level);
  return g;
}
export async function endGiveaway(g, reroll = false) {
  const guild = B.client.guilds.cache.get(g.guild), ch = guild?.channels.cache.get(g.channel);
  const pool = J(g.entrants, []).filter(u => !reroll || !J(g.picked, []).includes(u)); for (let k = pool.length - 1; k > 0; k--) { const r = crypto.randomInt(k + 1); [pool[k], pool[r]] = [pool[r], pool[k]]; } // everyone has the same chance
  // (1.13) somebody who left the server can't win any more. Only when Discord says so: a hiccup throws nobody out
  const picked = []; for (const u of pool) { if (picked.length >= g.winners) break; if (guild && await guild.members.fetch(u).then(() => false, e => e?.code === 10007 || e?.code === 10013)) continue; picked.push(u); }
  db.run('UPDATE giveaways SET ended = 1, picked = ? WHERE message = ?', JSON.stringify(picked), g.message);
  g.ended = 1; g.picked = JSON.stringify(picked);
  if (!ch) return picked;
  const msg = await ch.messages.fetch(g.message).catch(() => null);
  if (msg) await msg.edit({ embeds: [gwCard(g)], components: [gwRow(J(g.entrants, []).length, true)] }).catch(() => { });
  await ch.send({ content: picked.length ? `🎉 ${picked.map(u => `<@${u}>`).join(', ')} won **${g.prize}**!${reroll ? ' (reroll)' : ''}` : `nobody entered the **${g.prize}** giveaway 🧸`, ...(msg ? { reply: { messageReference: msg.id } } : {}) }).catch(() => { });
  for (const u of picked) B.client.users.fetch(u).then(x => x.send({ embeds: [embed(`you won **${g.prize}** in **${guild.name}** 🎉\n[to the giveaway](https://discord.com/channels/${g.guild}/${g.channel}/${g.message})`, { color: COLOR.pink })] })).catch(() => { }); // (1.13) their DMs may be closed
  return picked;
}

/* ---------------- suggestions ---------------- */
const sgRow = (id, up, down) => new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId(`sg:up:${id}`).setLabel(String(up)).setEmoji('👍').setStyle(ButtonStyle.Success),
  new ButtonBuilder().setCustomId(`sg:down:${id}`).setLabel(String(down)).setEmoji('👎').setStyle(ButtonStyle.Danger));
const sgCard = (s, author) => embed(s.text, { author: { name: author?.username || 'someone', iconURL: author?.displayAvatarURL?.() }, title: `suggestion #${s.id}`, color: { open: COLOR.pink, accepted: COLOR.ok, denied: COLOR.bad, considered: COLOR.warn, done: COLOR.ok }[s.status], fields: [{ name: 'status', value: s.status + (s.note ? `\n> ${s.note}` : '') }] });

export async function answerSuggestion(guild, s, status, note) {
  s.status = status; s.note = note || null;
  db.run('UPDATE suggestions SET status = ?, note = ? WHERE id = ?', s.status, s.note, s.id);
  const u = await B.client.users.fetch(s.author).catch(() => null), msg = await guild.channels.cache.get(s.channel)?.messages.fetch(s.message).catch(() => null);
  if (msg) await msg.edit({ embeds: [sgCard(s, u)] }).catch(() => { });
  if (u) u.send({ embeds: [embed(`Your suggestion #${s.id} in **${guild.name}** was **${s.status}**.${s.note ? `\n> ${s.note}` : ''}\n\n${cut(s.text, 500)}`)] }).catch(() => { });
}
export function register() {
  B.slash(new S().setName('giveaway').setDescription('Giveaways').setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand(s => s.setName('start').setDescription('Start a giveaway here').addStringOption(o => o.setName('prize').setDescription('Prize').setRequired(true).setMaxLength(200))
      .addStringOption(o => o.setName('duration').setDescription('e.g. 1h, 2d').setRequired(true)).addIntegerOption(o => o.setName('winners').setDescription('How many winners').setMinValue(1).setMaxValue(20))
      .addRoleOption(o => o.setName('only_role').setDescription('Only people with this role can enter')).addIntegerOption(o => o.setName('min_level').setDescription('Only people from this level up can enter, e.g. 5 or 10').setMinValue(1).setMaxValue(500)))
    .addSubcommand(s => s.setName('end').setDescription('End a giveaway now').addStringOption(o => o.setName('message_id').setDescription('Giveaway message ID').setRequired(true)))
    .addSubcommand(s => s.setName('reroll').setDescription('Pick new winners').addStringOption(o => o.setName('message_id').setDescription('Giveaway message ID').setRequired(true)))
    .addSubcommand(s => s.setName('list').setDescription('Running giveaways')), async i => {
    const sub = i.options.getSubcommand();
    if (sub === 'start') {
      const d = parseTime(i.options.getString('duration')); if (!d || d < 10e3) return fail(i, 'Give a duration like `1h` or `2d`.');
      const g = await startGiveaway(i.channel, { host: i.user.id, prize: i.options.getString('prize'), winners: i.options.getInteger('winners') || 1, ms: d, role: i.options.getRole('only_role')?.id, level: i.options.getInteger('min_level') || 0 });
      return ok(i, `Giveaway started, ends ${ts(g.ends)}.`, { ephemeral: true });
    }
    if (sub === 'list') { const r = db.all('SELECT * FROM giveaways WHERE guild = ? AND ended = 0', i.guild.id); return say(i, r.map(g => `**${g.prize}** in <#${g.channel}> · ends ${ts(g.ends)} · ${J(g.entrants, []).length} entries · \`${g.message}\``).join('\n') || 'No giveaways running.', { ephemeral: true }); }
    const g = db.get('SELECT * FROM giveaways WHERE message = ? AND guild = ?', i.options.getString('message_id').trim(), i.guild.id); if (!g) return fail(i, 'No giveaway with that ID.');
    if (sub === 'end' && g.ended) return fail(i, 'It already ended.');
    if (sub === 'reroll' && !g.ended) return fail(i, 'End it first.');
    const w = await endGiveaway(g, sub === 'reroll'); ok(i, `Done: ${w.map(u => `<@${u}>`).join(', ') || 'no entries'}`, { ephemeral: true });
  });
  B.button('gw', async i => {
    const g = db.get('SELECT * FROM giveaways WHERE message = ?', i.message.id); if (!g || g.ended) return fail(i, 'This giveaway is over.');
    if (g.role && !i.member.roles.cache.has(g.role)) return fail(i, `Only <@&${g.role}> can enter.`);
    const e = J(g.entrants, []), k = e.indexOf(i.user.id), joined = k < 0;
    if (joined && g.level) { const l = levelHere(i.guild.id, i.user.id); if (l < g.level) return fail(i, `This one is from **level ${g.level}** up, you're level **${l}**. Chat a bit and come back before it ends 🧸`); }
    joined ? e.push(i.user.id) : e.splice(k, 1);
    db.run('UPDATE giveaways SET entrants = ? WHERE message = ?', JSON.stringify(e), g.message);
    await i.update({ components: [gwRow(e.length)] });
    i.followUp({ content: joined ? '🎉 You\'re in! Press again to leave.' : 'You left the giveaway.', flags: 64 }).catch(() => { });
  });
  B.every(15e3, async () => { for (const g of db.all('SELECT * FROM giveaways WHERE ended = 0 AND ends <= ?', Date.now())) await endGiveaway(g); }, 'giveaways');

  /* suggestions */
  B.slash(new S().setName('suggest').setDescription('Suggest something for the server').addStringOption(o => o.setName('idea').setDescription('Your idea').setRequired(true).setMaxLength(1500)), async i => {
    const s = settings(i.guild).suggestions, ch = i.guild.channels.cache.get(s.channel); if (!ch?.isTextBased()) return fail(i, 'Suggestions aren\'t set up here (staff: `/suggestions channel`).');
    const r = db.run('INSERT INTO suggestions (guild, channel, author, text) VALUES (?, ?, ?, ?)', i.guild.id, ch.id, i.user.id, i.options.getString('idea'));
    const row = db.get('SELECT * FROM suggestions WHERE id = ?', r.lastInsertRowid);
    const m = await ch.send({ embeds: [sgCard(row, i.user)], components: [sgRow(row.id, 0, 0)] });
    db.run('UPDATE suggestions SET message = ? WHERE id = ?', m.id, row.id);
    if (s.threads) await m.startThread({ name: `suggestion #${row.id}`.slice(0, 90) }).catch(() => { });
    ok(i, `Suggestion #${row.id} posted in ${ch}.`, { ephemeral: true });
  });
  B.button('sg', async (i, dir, id) => {
    const s = db.get('SELECT * FROM suggestions WHERE id = ?', +id); if (!s) return fail(i, 'Suggestion not found.');
    const up = J(s.up, []).filter(u => u !== i.user.id), down = J(s.down, []).filter(u => u !== i.user.id);
    const had = (dir === 'up' ? J(s.up, []) : J(s.down, [])).includes(i.user.id);
    if (!had) (dir === 'up' ? up : down).push(i.user.id);
    db.run('UPDATE suggestions SET up = ?, down = ? WHERE id = ?', JSON.stringify(up), JSON.stringify(down), s.id);
    i.update({ components: [sgRow(s.id, up.length, down.length)] });
  });
  B.slash(new S().setName('suggestions').setDescription('Suggestion settings and answers').setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand(s => s.setName('channel').setDescription('Where suggestions go').addChannelOption(o => o.setName('channel').setDescription('Channel').setRequired(true).addChannelTypes(ChannelType.GuildText)).addBooleanOption(o => o.setName('threads').setDescription('Make a thread for each one')))
    .addSubcommand(s => s.setName('answer').setDescription('Accept, deny, consider or mark done').addIntegerOption(o => o.setName('id').setDescription('Suggestion #').setRequired(true))
      .addStringOption(o => o.setName('status').setDescription('Status').setRequired(true).addChoices(...['accepted', 'denied', 'considered', 'done', 'open'].map(k => ({ name: k, value: k })))).addStringOption(o => o.setName('note').setDescription('Why').setMaxLength(500))), async i => {
    if (i.options.getSubcommand() === 'channel') { update(i.guild, s => { s.suggestions.channel = i.options.getChannel('channel').id; const t = i.options.getBoolean('threads'); if (t != null) s.suggestions.threads = t; }); return ok(i, `Suggestions go to ${i.options.getChannel('channel')}. Members use \`/suggest\`.`); }
    const s = db.get('SELECT * FROM suggestions WHERE guild = ? AND id = ?', i.guild.id, i.options.getInteger('id')); if (!s) return fail(i, 'No such suggestion.');
    await answerSuggestion(i.guild, s, i.options.getString('status'), i.options.getString('note'));
    ok(i, `Suggestion #${s.id} → **${s.status}**.`);
  });

  /* starboard */
  B.slash(new S().setName('starboard').setDescription('Messages with enough ⭐ get reposted').setDefaultMemberPermissions(P.ManageGuild)
    .addChannelOption(o => o.setName('channel').setDescription('Starboard channel (empty = off)').addChannelTypes(ChannelType.GuildText))
    .addIntegerOption(o => o.setName('stars').setDescription('How many stars needed').setMinValue(1).setMaxValue(100)).addStringOption(o => o.setName('emoji').setDescription('Emoji (default ⭐)')), async i => {
    update(i.guild, s => { s.starboard.channel = i.options.getChannel('channel')?.id || null; const n = i.options.getInteger('stars'), e = i.options.getString('emoji'); if (n) s.starboard.threshold = n; if (e) s.starboard.emoji = e.trim(); });
    const s = settings(i.guild).starboard; ok(i, s.channel ? `Starboard: <#${s.channel}> · ${s.threshold} × ${s.emoji}` : 'Starboard is off.');
  });
  const star = async r => {
    if (r.partial) await r.fetch().catch(() => { }); const m = r.message.partial ? await r.message.fetch().catch(() => null) : r.message; if (!m?.guild) return;
    const s = settings(m.guild).starboard; if (!s.channel || m.channelId === s.channel) return;
    if ((r.emoji.id ? `<${r.emoji.animated ? 'a' : ''}:${r.emoji.name}:${r.emoji.id}>` : r.emoji.name) !== s.emoji && r.emoji.name !== s.emoji) return;
    let count = r.count; if (!s.selfStar && r.users.cache.has(m.author.id)) count--;
    const ch = m.guild.channels.cache.get(s.channel); if (!ch) return;
    const row = db.get('SELECT * FROM starboard WHERE message = ?', m.id);
    const card = { content: `${s.emoji} **${count}** · ${m.channel}`, embeds: [embed(`${cut(m.content, 3800)}\n\n[jump to message](${m.url})`, { author: { name: m.author.username, iconURL: m.author.displayAvatarURL() }, image: m.attachments.find(a => a.contentType?.startsWith('image'))?.url, color: 0xffd36e, time: new Date(m.createdTimestamp) })] };
    if (row) { const sm = await ch.messages.fetch(row.star).catch(() => null); if (count < s.threshold) { await sm?.delete().catch(() => { }); db.run('DELETE FROM starboard WHERE message = ?', m.id); } else await sm?.edit(card).catch(() => { }); return; }
    if (count >= s.threshold) { const sm = await ch.send(card); db.run('INSERT INTO starboard (message, guild, star, count) VALUES (?, ?, ?, ?)', m.id, m.guild.id, sm.id, count); }
  };
  B.on('messageReactionAdd', star); B.on('messageReactionRemove', star);

  /* reminders */
  B.slash(new S().setName('remind').setDescription('Reminders').setDMPermission(true)
    .addSubcommand(s => s.setName('me').setDescription('Remind me later').addStringOption(o => o.setName('in').setDescription('e.g. 10m, 2h, 3d').setRequired(true)).addStringOption(o => o.setName('about').setDescription('What').setRequired(true).setMaxLength(1000))
      .addStringOption(o => o.setName('repeat').setDescription('Repeat every … (e.g. 1d)')))
    .addSubcommand(s => s.setName('list').setDescription('Your reminders'))
    .addSubcommand(s => s.setName('delete').setDescription('Delete a reminder').addIntegerOption(o => o.setName('id').setDescription('Reminder id').setRequired(true))), async i => {
    const sub = i.options.getSubcommand();
    if (sub === 'list') return say(i, db.all('SELECT * FROM reminders WHERE user = ? ORDER BY at', i.user.id).map(r => `\`${r.id}\` ${ts(r.at)}${r.every ? ` (every ${dur(r.every)})` : ''}: ${cut(r.text, 100)}`).join('\n') || 'No reminders.', { ephemeral: true });
    if (sub === 'delete') { const r = db.run('DELETE FROM reminders WHERE id = ? AND user = ?', i.options.getInteger('id'), i.user.id); return r.changes ? ok(i, 'Deleted.', { ephemeral: true }) : fail(i, 'Not found.'); }
    const d = parseTime(i.options.getString('in')), rep = parseTime(i.options.getString('repeat'));
    if (!d) return fail(i, 'Give a time like `10m` or `2h`.');
    if (rep && rep < 10 * 60e3) return fail(i, 'Repeats need to be at least 10 minutes apart.');
    const at = Date.now() + d; db.run('INSERT INTO reminders (user, channel, guild, at, text, every) VALUES (?, ?, ?, ?, ?, ?)', i.user.id, i.channelId, i.guildId || null, at, i.options.getString('about'), rep || 0);
    ok(i, `I'll remind you ${ts(at)} 🧸`, { ephemeral: true });
  });
  B.every(15e3, async () => {
    for (const r of db.all('SELECT * FROM reminders WHERE at <= ?', Date.now())) {
      if (r.every) db.run('UPDATE reminders SET at = ? WHERE id = ?', r.at + r.every * Math.max(1, Math.ceil((Date.now() - r.at) / r.every)), r.id); else db.run('DELETE FROM reminders WHERE id = ?', r.id);
      const msg = { content: `<@${r.user}>`, embeds: [embed(`⏰ ${r.text}`, { color: COLOR.pink })], allowedMentions: { users: [r.user] } };
      const ch = r.guild ? B.client.channels.cache.get(r.channel) : null;
      const sent = ch?.isTextBased() ? await ch.send(msg).catch(() => null) : null;
      if (!sent) await B.client.users.fetch(r.user).then(u => u.send(msg)).catch(() => { });
    }
    for (const s of db.all('SELECT * FROM scheduled WHERE at <= ?', Date.now())) {
      if (s.every) db.run('UPDATE scheduled SET at = ? WHERE id = ?', s.at + s.every * Math.max(1, Math.ceil((Date.now() - s.at) / s.every)), s.id); else db.run('DELETE FROM scheduled WHERE id = ?', s.id);
      const ch = B.client.channels.cache.get(s.channel); if (ch?.isTextBased()) { const by = await ch.guild?.members.fetch(s.author).catch(() => null), roles = isOwner(s.author) || by?.permissions.has(P.MentionEveryone); await ch.send({ content: s.text, allowedMentions: { parse: roles ? ['users', 'roles'] : ['users'] } }).catch(() => { }); }
    }
  }, 'reminders');

  B.slash(new S().setName('schedule').setDescription('Messages bear sends later or on repeat').setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand(s => s.setName('add').setDescription('Schedule a message').addChannelOption(o => o.setName('channel').setDescription('Where').setRequired(true).addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
      .addStringOption(o => o.setName('in').setDescription('First time, e.g. 1h or 2027-01-01 18:00').setRequired(true)).addStringOption(o => o.setName('text').setDescription('Message').setRequired(true).setMaxLength(2000)).addStringOption(o => o.setName('repeat').setDescription('Repeat every … (e.g. 1d, 1w)')))
    .addSubcommand(s => s.setName('list').setDescription('Scheduled messages'))
    .addSubcommand(s => s.setName('delete').setDescription('Delete one').addIntegerOption(o => o.setName('id').setDescription('Id').setRequired(true))), async i => {
    const sub = i.options.getSubcommand();
    if (sub === 'list') return say(i, db.all('SELECT * FROM scheduled WHERE guild = ? ORDER BY at', i.guild.id).map(s => `\`${s.id}\` <#${s.channel}> ${ts(s.at)}${s.every ? ` every ${dur(s.every)}` : ''}: ${cut(s.text, 80)}`).join('\n') || 'Nothing scheduled.', { ephemeral: true });
    if (sub === 'delete') { const r = db.run('DELETE FROM scheduled WHERE guild = ? AND id = ?', i.guild.id, i.options.getInteger('id')); return r.changes ? ok(i, 'Deleted.') : fail(i, 'Not found.'); }
    const v = i.options.getString('in'), d = parseTime(v), at = d ? Date.now() + d : Date.parse(v), rep = parseTime(i.options.getString('repeat'));
    if (!at || isNaN(at)) return fail(i, 'Give a time like `1h` or a date like `2027-01-01 18:00`.');
    if (rep && rep < 30 * 60e3) return fail(i, 'Repeats need to be at least 30 minutes apart.');
    db.run('INSERT INTO scheduled (guild, channel, text, at, every, author) VALUES (?, ?, ?, ?, ?, ?)', i.guild.id, i.options.getChannel('channel').id, i.options.getString('text'), at, rep || 0, i.user.id);
    ok(i, `Scheduled for ${ts(at)}${rep ? `, then every ${dur(rep)}` : ''}.`);
  });

  /* birthdays */
  B.slash(new S().setName('birthday').setDescription('Birthdays')
    .addSubcommand(s => s.setName('set').setDescription('Save your birthday').addIntegerOption(o => o.setName('day').setDescription('Day').setRequired(true).setMinValue(1).setMaxValue(31)).addIntegerOption(o => o.setName('month').setDescription('Month').setRequired(true).setMinValue(1).setMaxValue(12)))
    .addSubcommand(s => s.setName('remove').setDescription('Forget your birthday'))
    .addSubcommand(s => s.setName('list').setDescription('Upcoming birthdays'))
    .addSubcommand(s => s.setName('setup').setDescription('Where birthdays are announced (staff)').addChannelOption(o => o.setName('channel').setDescription('Channel').setRequired(true).addChannelTypes(ChannelType.GuildText)).addRoleOption(o => o.setName('role').setDescription('Role for the birthday person (for the day)'))), async i => {
    const sub = i.options.getSubcommand();
    if (sub === 'setup') { if (!isMod(i.member, P.ManageGuild)) return fail(i, 'Staff only.'); update(i.guild, s => { s.birthdays.channel = i.options.getChannel('channel').id; s.birthdays.role = i.options.getRole('role')?.id || null; }); return ok(i, `Birthdays are announced in ${i.options.getChannel('channel')}.`); }
    if (sub === 'remove') { db.run('DELETE FROM birthdays WHERE guild = ? AND user = ?', i.guild.id, i.user.id); return ok(i, 'Birthday removed.', { ephemeral: true }); }
    if (sub === 'set') { db.run('INSERT INTO birthdays (guild, user, month, day) VALUES (?, ?, ?, ?) ON CONFLICT (guild, user) DO UPDATE SET month = excluded.month, day = excluded.day', i.guild.id, i.user.id, i.options.getInteger('month'), i.options.getInteger('day')); return ok(i, `Saved: ${i.options.getInteger('day')}.${i.options.getInteger('month')}. 🎂`, { ephemeral: true }); }
    const now = new Date(), key = b => { const d = new Date(now.getFullYear(), b.month - 1, b.day); if (d < new Date(now.getFullYear(), now.getMonth(), now.getDate())) d.setFullYear(now.getFullYear() + 1); return d.getTime(); };
    const rows = db.all('SELECT * FROM birthdays WHERE guild = ?', i.guild.id).sort((a, b) => key(a) - key(b)).slice(0, 15);
    say(i, embed(rows.map(b => `🎂 <@${b.user}> · ${b.day}.${b.month}. ${ts(key(b), 'R')}`).join('\n') || 'No birthdays saved. Use `/birthday set`.', { title: 'upcoming birthdays' }));
  });
  B.every(30 * 60e3, async () => {
    const d = new Date(), today = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    for (const g of B.client.guilds.cache.values()) {
      const s = settings(g).birthdays; if (!s.channel) continue;
      const doneKey = `bday:${g.id}`; const done = db.kvGet(doneKey, {});
      if (s.role) for (const [u, day] of Object.entries(done)) if (day !== today) { const m = await g.members.fetch(u).catch(() => null); await m?.roles.remove(s.role).catch(() => { }); delete done[u]; }
      for (const b of db.all('SELECT * FROM birthdays WHERE guild = ? AND month = ? AND day = ?', g.id, d.getMonth() + 1, d.getDate())) {
        if (done[b.user] === today) continue; done[b.user] = today;
        const m = await g.members.fetch(b.user).catch(() => null); if (!m) continue;
        if (s.role) await m.roles.add(s.role).catch(() => { });
        const file = s.image ? await birthdayCard(m.user, nameOf(m.user, m)) : null, ch = g.channels.cache.get(s.channel), text = `🎂 happy birthday ${m}! 🧸🍪`;
        await ch?.send(file ? boxed(text, file, { users: [m.id] }) : { content: text, allowedMentions: { users: [m.id] } }).catch(() => { });
      }
      db.kvSet(doneKey, done);
    }
  }, 'birthdays');
}
