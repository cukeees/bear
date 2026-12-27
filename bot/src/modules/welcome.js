// Welcome + goodbye messages, auto roles, verification button with a captcha, sticky roles (given back when someone rejoins).
import { SlashCommandBuilder as S, PermissionFlagsBits as P, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, AttachmentBuilder } from 'discord.js';
import { B } from '../bear.js';
import { db, settings, update, DEFAULTS } from '../db.js';
import { embed, ok, fail, fill, COLOR, say, ts, giveable, pick } from '../util.js';
import { stat } from './logging.js';
import { log } from '../log.js';
import { code, picture } from '../captcha.js';
import { doorCard, welcomeCard, goodbyeCard, levelCard, boostCard, birthdayCard, boxed, nameOf } from '../cards.js';
import { add } from './economy.js';

const HELLO = ['{user} just walked in. welcome to **{server}** 🧸', 'one fresh {user}, straight out of the oven 🍪', 'the door opens… it\'s {user}! welcome 🧸', 'everyone say hi to {user} ☕', '{user} joined the table. there\'s a cookie waiting for you 🍪'];
const rush = new Map();
function crowd(g) { const now = Date.now(), l = (rush.get(g) || []).filter(t => now - t < 60e3); l.push(now); rush.set(g, l); return l.length > 6; }
const hiRow = (id, w = 0, c = 0) => new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`hi:w:${id}`).setEmoji('👋').setLabel(w ? `say hi · ${w}` : 'say hi').setStyle(ButtonStyle.Secondary), new ButtonBuilder().setCustomId(`hi:c:${id}`).setEmoji('🍪').setLabel(c ? `give a cookie · ${c}` : 'give a cookie').setStyle(ButtonStyle.Secondary)).toJSON();
async function greet(member, kind) {
  const s = settings(member.guild), w = s[kind]; if (!w.enabled || !w.channel) return;
  const ch = member.guild.channels.cache.get(w.channel); if (!ch?.isTextBased()) return;
  let text = fill(w.message, member); const g = member.guild;
  if (w.image && w.embed !== false && !crowd(g.id)) { // the moving picture. In a rush (or a raid) only the text
    const name = nameOf(member.user, member), hi = kind === 'welcome', file = await (hi ? welcomeCard(member.user, name, { server: g.name, count: g.memberCount, guild: g.id }) : goodbyeCard(member.user, name));
    if (hi && w.message === DEFAULTS.welcome.message) text = fill(pick(HELLO), member); const big = hi && g.memberCount % 25 === 0;
    if (file && await ch.send(boxed(text, file, { users: hi ? [member.id] : [], accent: hi ? COLOR.pink : COLOR.brown, small: big ? `🎉 that makes ${g.memberCount} of us!` : null, rows: hi ? [hiRow(member.id)] : [] })).then(() => true, e => { log.warn('[welcome]', e.message); return false; })) return;
  }
  if (kind === 'welcome' && w.embed) await ch.send({ content: `${member}`, embeds: [embed(text, { color: COLOR.pink, thumb: member.user.displayAvatarURL({ size: 256 }), title: `welcome to ${member.guild.name}` })], allowedMentions: { users: [member.id] } }).catch(() => { });
  else await ch.send({ content: text, allowedMentions: { users: kind === 'welcome' ? [member.id] : [] } }).catch(() => { });
}

// a thank-you when someone starts to boost
async function boosted(m) {
  const g = m.guild, s = settings(g), b = s.boosts; if (!b.enabled) return; const ch = g.channels.cache.get(b.channel || g.systemChannelId || s.welcome.channel); if (!ch?.isTextBased()) return;
  const file = await boostCard(m.user, nameOf(m.user, m), g.premiumSubscriptionCount); await ch.send(boxed(fill(b.message, m), file, { users: [m.id] })).catch(() => { });
}

export function register() {
  B.on('guildMemberUpdate', async (a, b) => { if (!a.partial && !a.premiumSince && b.premiumSince) await boosted(b); });
  B.button('hi', async (i, what, id) => { // say hi / give a cookie, once each
    if (i.user.id === id) return say(i, 'That\'s you! The others can say hi to you here.', { ephemeral: true });
    const key = `hi:${i.guild.id}`, all = db.kvGet(key, []); let e = all.find(x => x.m === i.message.id); if (!e) { e = { m: i.message.id, w: [], c: [] }; all.push(e); if (all.length > 60) all.shift(); }
    const l = what === 'c' ? e.c : e.w; if (l.includes(i.user.id)) return say(i, what === 'c' ? 'You already gave them a cookie.' : 'You already said hi.', { ephemeral: true });
    l.push(i.user.id); db.kvSet(key, all); if (what === 'c' && settings(i.guild).economy.enabled) add(i.guild.id, id, 10); return i.update({ components: [hiRow(id, e.w.length, e.c.length)] });
  });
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
    .addSubcommand(s => s.setName('test').setDescription('See a card with your own picture on it').addStringOption(o => o.setName('card').setDescription('Which one').addChoices({ name: 'welcome: latte', value: 'latte' }, { name: 'welcome: café', value: 'cafe' }, { name: 'welcome: record', value: 'record' }, { name: 'goodbye', value: 'goodbye' }, { name: 'level up', value: 'level' }, { name: 'boost', value: 'boost' }, { name: 'birthday', value: 'birthday' }))), async i => {
    const sub = i.options.getSubcommand();
    if (sub === 'set' || sub === 'goodbye') {
      const k = sub === 'set' ? 'welcome' : 'goodbye';
      update(i.guild, s => { s[k].enabled = true; s[k].channel = i.options.getChannel('channel').id; const m = i.options.getString('message'); if (m) s[k].message = m; const e = i.options.getBoolean('embed'); if (e != null) s.welcome.embed = e; });
      return ok(i, `${k === 'welcome' ? 'Welcome' : 'Goodbye'} messages go to ${i.options.getChannel('channel')}.\nPreview: ${fill(settings(i.guild)[k].message, i.member)}`);
    }
    if (sub === 'dm') { const m = i.options.getString('message'); update(i.guild, s => { s.welcome.dm = !!m; s.welcome.dmMessage = m || ''; }); return ok(i, m ? 'New members get a DM too.' : 'Welcome DMs are off.'); }
    if (sub === 'off') { update(i.guild, s => { s[i.options.getString('which')].enabled = false; }); return ok(i, `${i.options.getString('which')} is off.`); }
    await i.deferReply({ flags: 64 }); const k = i.options.getString('card') || 'any', s = settings(i.guild), n = nameOf(i.user, i.member), g = i.guild;
    const file = await (k === 'goodbye' ? goodbyeCard(i.user, n) : k === 'level' ? levelCard(i.user, n, 15) : k === 'boost' ? boostCard(i.user, n, g.premiumSubscriptionCount || 1) : k === 'birthday' ? birthdayCard(i.user, n) : welcomeCard(i.user, n, { server: g.name, count: g.memberCount, guild: g.id, style: k }));
    const w = k === 'goodbye' ? s.goodbye : s.welcome, on = w.enabled && w.channel; return i.editReply(boxed(['level', 'boost', 'birthday'].includes(k) ? 'This is how it looks.' : on ? `This is how it looks in <#${w.channel}>.` : `This is how it looks. It's off right now: \`/welcome ${k === 'goodbye' ? 'goodbye' : 'set'}\` turns it on.`, file, { small: 'Only you can see this.' }));
  });

  B.slash(new S().setName('autorole').setDescription('Roles everyone gets when they join').setDefaultMemberPermissions(P.ManageRoles)
    .addSubcommand(s => s.setName('add').setDescription('Add an auto role').addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true)).addBooleanOption(o => o.setName('bots').setDescription('For bots instead of people')))
    .addSubcommand(s => s.setName('remove').setDescription('Remove an auto role').addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true)))
    .addSubcommand(s => s.setName('list').setDescription('Show auto roles'))
    .addSubcommand(s => s.setName('restore').setDescription('Give people their old roles back when they rejoin').addBooleanOption(o => o.setName('on').setDescription('On or off').setRequired(true))), async i => {
    const sub = i.options.getSubcommand(), r = i.options.getRole('role');
    const no = r && sub !== 'remove' && giveable(i.member, r); if (no) return fail(i, `${no}.`);
    if (sub === 'add') { const k = i.options.getBoolean('bots') ? 'botRoles' : 'autoroles'; update(i.guild, s => { s[k] = [...new Set([...s[k], r.id])]; }); return ok(i, `New ${k === 'botRoles' ? 'bots' : 'members'} get ${r}.`); }
    if (sub === 'remove') { update(i.guild, s => { s.autoroles = s.autoroles.filter(x => x !== r.id); s.botRoles = s.botRoles.filter(x => x !== r.id); }); return ok(i, `${r} is no longer an auto role.`); }
    if (sub === 'restore') { update(i.guild, s => { s.restoreRoles = i.options.getBoolean('on'); }); return ok(i, `Giving roles back on rejoin: **${i.options.getBoolean('on') ? 'on' : 'off'}**.`); }
    const s = settings(i.guild); say(i, `**People:** ${s.autoroles.map(x => `<@&${x}>`).join(' ') || '—'}\n**Bots:** ${s.botRoles.map(x => `<@&${x}>`).join(' ') || '—'}\n**Give roles back on rejoin:** ${s.restoreRoles ? 'on' : 'off'}`, { ephemeral: true });
  });

  B.slash(new S().setName('verify').setDescription('A verify button with a captcha that gives a role').setDefaultMemberPermissions(P.ManageRoles)
    .addSubcommand(s => s.setName('setup').setDescription('Post the verify button here').addRoleOption(o => o.setName('role').setDescription('Role people get').setRequired(true))
      .addStringOption(o => o.setName('message').setDescription('Text above the button').setMaxLength(1500))
      .addRoleOption(o => o.setName('remove_role').setDescription('Role taken away when they verify (e.g. "unverified")'))
      .addBooleanOption(o => o.setName('captcha').setDescription('Letters in a picture to type first (default: on)'))
      .addIntegerOption(o => o.setName('min_account_days').setDescription('Accounts younger than this can\'t verify (0 = anyone)').setMinValue(0).setMaxValue(365)))
    .addSubcommand(s => s.setName('captcha').setDescription('Turn the captcha on or off').addBooleanOption(o => o.setName('on').setDescription('On').setRequired(true)))
    .addSubcommand(s => s.setName('member').setDescription('Let someone in by hand (e.g. if they can\'t read the picture)').addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)))
    .addSubcommand(s => s.setName('stats').setDescription('How many people verified or failed')), async i => {
    const sub = i.options.getSubcommand();
    if (sub === 'captcha') { update(i.guild, s => { s.verify.captcha = i.options.getBoolean('on'); }); return ok(i, `The captcha is ${i.options.getBoolean('on') ? 'on' : 'off'}. Buttons you already posted follow along.`); }
    if (sub === 'stats') {
      const r = db.get('SELECT SUM(verified) AS v, SUM(captchafail) AS f FROM stats WHERE guild = ? AND day > ?', i.guild.id, new Date(Date.now() - 30 * 86400e3).toISOString().slice(0, 10));
      return say(i, `Last 30 days: **${r.v || 0}** verified · **${r.f || 0}** wrong captcha answers.`, { ephemeral: true });
    }
    if (sub === 'member') { const m = i.options.getMember('user'); if (!m) return fail(i, 'They aren\'t in this server.'); const bad = await letIn(m); return bad ? fail(i, bad) : ok(i, `${m} is verified.`); }
    const r = i.options.getRole('role'); const no = giveable(i.member, r) || (i.options.getRole('remove_role') && giveable(i.member, i.options.getRole('remove_role'))); if (no) return fail(i, `${no}.`);
    update(i.guild, s => { s.verify.role = r.id; s.verify.removeRole = i.options.getRole('remove_role')?.id || null; s.verify.captcha = i.options.getBoolean('captcha') ?? true; s.verify.minAgeDays = i.options.getInteger('min_account_days') || 0; });
    await postVerify(i.channel, i.options.getString('message'));
    ok(i, `Verification button posted. Captcha: **${settings(i.guild).verify.captcha ? 'on' : 'off'}**.`, { ephemeral: true });
  });

  // button → picture only they can see → "type the letters" → window with one box
  B.button('verify', async i => {
    const v = settings(i.guild).verify; if (!v.role) return fail(i, 'Verification isn\'t set up.');
    if (i.member.roles.cache.has(v.role)) return say(i, 'You\'re already verified 🧸', { ephemeral: true });
    const age = Date.now() - i.user.createdTimestamp;
    if (v.minAgeDays && age < v.minAgeDays * 86400e3) return fail(i, `Your Discord account is too new for this server. It has to be ${v.minAgeDays} day${v.minAgeDays === 1 ? '' : 's'} old: come back ${ts(i.user.createdTimestamp + v.minAgeDays * 86400e3)}, or ask the staff.`);
    if (!v.captcha) return welcomeIn(i);
    const wait = blocked.get(key(i)) - Date.now(); if (wait > 0) return fail(i, `Too many wrong answers. Try again ${ts(Date.now() + wait)}.`);
    const c = open.get(key(i)); if (c?.pics >= 6 && Date.now() - c.at < LIFE) return fail(i, 'That\'s enough new pictures. Wait five minutes, or ask the staff to let you in.');
    await i.reply({ ...challenge(i), flags: 64 });
  });
  B.button('vcap', async (i, act) => {
    const c = open.get(key(i));
    if (act === 'new') {
      if (!c || Date.now() - c.at > LIFE) return i.update({ content: 'That took too long. Press **verify** again for a new picture.', embeds: [], components: [], attachments: [] });
      if (c.pics >= 6) return fail(i, 'That\'s enough new pictures. Take this one, or ask the staff to let you in.');
      return i.update({ ...challenge(i), attachments: [] });
    }
    if (!c || Date.now() - c.at > LIFE) return i.update({ content: 'That took too long. Press **verify** again for a new picture.', embeds: [], components: [], attachments: [] });
    await i.showModal(new ModalBuilder().setCustomId('vcap').setTitle('type the letters').addComponents(new ActionRowBuilder().addComponents(
      new TextInputBuilder().setCustomId('code').setLabel('the 5 letters or numbers in the picture').setStyle(TextInputStyle.Short).setMinLength(1).setMaxLength(12).setRequired(true).setPlaceholder('big or small letters, both work'))));
  });
  B.modal('vcap', async i => {
    const k = key(i), c = open.get(k), gone = t => i.isFromMessage() ? i.update({ content: t, embeds: [], components: [], attachments: [] }) : say(i, t, { ephemeral: true });
    if (!c || Date.now() - c.at > LIFE) { open.delete(k); return gone('That took too long. Press **verify** again for a new picture.'); }
    const typed = i.fields.getTextInputValue('code').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (typed === c.code) { open.delete(k); return welcomeIn(i); }
    stat(i.guild.id, 'captchafail'); c.wrong++;
    if (c.wrong >= 3) { open.delete(k); blocked.set(k, Date.now() + 5 * 60e3); log.info(`[verify] ${i.guild.name}: ${i.user.tag} got the captcha wrong 3 times`); return gone('❌ Three wrong answers. You can try again in 5 minutes.'); }
    const next = challenge(i, `❌ That wasn't it. Here's a new one (${3 - c.wrong} ${c.wrong === 2 ? 'try' : 'tries'} left).`);
    return i.isFromMessage() ? i.update({ ...next, attachments: [] }) : i.reply({ ...next, flags: 64 });
  });
  B.every(10 * 60e3, () => { const t = Date.now(); for (const [k, c] of open) if (t - c.at > LIFE) open.delete(k); for (const [k, x] of blocked) if (x < t) blocked.delete(k); }, 'captcha');
}

const open = new Map(), blocked = new Map(), LIFE = 5 * 60e3; // guild:user → the picture they have to solve
const key = i => i.guild.id + ':' + i.user.id;
function challenge(i, note) {
  const old = open.get(key(i)), c = { code: code(5), wrong: old?.wrong || 0, pics: note ? 1 : (old?.pics || 0) + 1, at: Date.now() };
  open.set(key(i), c);
  return { content: '', files: [new AttachmentBuilder(picture(c.code), { name: 'captcha.png' })], embeds: [embed(`${note ? note + '\n\n' : ''}Type the 5 letters or numbers you see. There is no O, I, S, B, Z or 0, 1, 2, 5, 8.`, { title: '🧸 are you a human?', image: 'attachment://captcha.png', footer: 'only you can see this · 5 minutes' })],
    components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('vcap:type').setLabel('type the letters').setEmoji('⌨️').setStyle(ButtonStyle.Success), new ButtonBuilder().setCustomId('vcap:new').setLabel('another picture').setEmoji('🔄').setStyle(ButtonStyle.Secondary))] };
}
async function letIn(m) {
  const v = settings(m.guild).verify, r = m.guild.roles.cache.get(v.role); if (!r) return 'Verification isn\'t set up (the role is missing).';
  try { await m.roles.add(r, 'verified'); } catch { return 'I couldn\'t give the role: my own role has to be above it, and I need Manage Roles.'; }
  if (v.removeRole) await m.roles.remove(v.removeRole).catch(() => { });
  stat(m.guild.id, 'verified'); return null;
}
async function welcomeIn(i) {
  const here = i.isModalSubmit?.() && i.isFromMessage(); await (here ? i.deferUpdate() : i.deferReply({ flags: 64 })); // giving roles can take a while when many people join
  const bad = await letIn(i.member), text = bad ? `❌ ${bad} Please tell the staff.` : '✅ You\'re verified. Welcome in!';
  if (here) return i.editReply({ content: '', embeds: [embed(text, { color: bad ? COLOR.bad : COLOR.ok })], components: [], attachments: [] });
  return say(i, text, { ephemeral: true, color: bad ? COLOR.bad : COLOR.ok });
}
export async function postVerify(ch, text) {
  const words = text || 'press the button below to get access to the server 🧸', row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('verify').setLabel('verify').setEmoji('🧸').setStyle(ButtonStyle.Success)), file = await doorCard(ch.guild.name);
  return ch.send(file ? boxed(`### ✅ verify\n${words}`, file, { rows: [row.toJSON()] }) : { embeds: [embed(words, { title: '✅ verify', color: COLOR.pink })], components: [row] });
}
