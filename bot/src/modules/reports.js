// Brew bug reports and feature requests: /report and /request open a short form, the result lands in the Brew team's
// channel (any server can send them, they all go to the channel set with /brew setup), staff answer with buttons and
// the person gets a DM when the status changes.
import { SlashCommandBuilder as S, PermissionFlagsBits as P, ChannelType, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { B } from '../bear.js';
import { db, settings } from '../db.js';
import { isOwner } from '../config.js';
import { embed, ok, fail, say, cut, esc, ts, COLOR } from '../util.js';
import { log } from '../log.js';

const STATUS = { new: ['🆕', 'new', COLOR.pink], seen: ['👀', 'seen', COLOR.info], working: ['🛠️', 'being worked on', COLOR.warn], planned: ['🗓️', 'planned', COLOR.warn], done: ['✅', 'done', COLOR.ok], wontfix: ['❌', 'won\'t do', COLOR.bad], duplicate: ['🔁', 'duplicate', COLOR.info] };
function target(guild, kind) {
  const pickCh = g => { const b = settings(g).brew; return g.channels.cache.get(kind === 'request' ? b.requestsChannel || b.reportsChannel : b.reportsChannel); };
  if (guild) { const c = pickCh(guild); if (c) return c; }
  for (const g of B.client.guilds.cache.values()) { const c = pickCh(g); if (c) return c; } // the Brew server
  return null;
}
function card(r, user) {
  const [icon, label, color] = STATUS[r.status] || STATUS.new, x = JSON.parse(r.extra || '{}');
  return embed(`${esc(r.text)}${x.steps ? `\n\n**steps**\n${esc(x.steps)}` : ''}${x.why ? `\n\n**why**\n${esc(x.why)}` : ''}`, {
    title: `${r.kind === 'bug' ? '🐞' : '✨'} ${cut(r.title, 200)}`, color, footer: `#${r.id} · ${r.kind === 'bug' ? 'bug report' : 'feature request'}`, time: new Date(r.at),
    author: user ? { name: user.username, iconURL: user.displayAvatarURL() } : undefined,
    fields: [{ name: 'status', value: `${icon} ${label}`, inline: true }, x.device && { name: 'device / version', value: cut(x.device, 200), inline: true }, { name: 'from', value: `<@${r.user}>`, inline: true }],
  });
}
const buttons = (id, kind) => [new ActionRowBuilder().addComponents(
  ...(kind === 'bug' ? ['seen', 'working', 'done', 'wontfix', 'duplicate'] : ['seen', 'planned', 'done', 'wontfix', 'duplicate']).map(s => new ButtonBuilder().setCustomId(`rep:${id}:${s}`).setEmoji(STATUS[s][0]).setLabel(STATUS[s][1]).setStyle(s === 'done' ? ButtonStyle.Success : s === 'wontfix' ? ButtonStyle.Danger : ButtonStyle.Secondary)))];
const field = (id, label, style, req, max, ph) => new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(style).setRequired(req).setMaxLength(max).setPlaceholder(ph || ''));

export function register() {
  B.slash(new S().setName('report').setDescription('Report a bug in Brew').setDMPermission(true), i => i.showModal(new ModalBuilder().setCustomId('rep:bug').setTitle('report a Brew bug 🐞').addComponents(
    field('title', 'what\'s wrong? (short)', TextInputStyle.Short, true, 120, 'lyrics stop scrolling on iPhone'),
    field('text', 'what happened?', TextInputStyle.Paragraph, true, 1500, 'what you expected and what happened instead'),
    field('steps', 'how can we make it happen?', TextInputStyle.Paragraph, false, 1000, '1. open … 2. tap … 3. …'),
    field('device', 'device and Brew version', TextInputStyle.Short, false, 120, 'iPhone 15 · Brew 1.0 / Windows 11 · 1.5.8 / cukees.com'))));
  B.slash(new S().setName('request').setDescription('Ask for a new Brew feature').setDMPermission(true), i => i.showModal(new ModalBuilder().setCustomId('rep:feature').setTitle('request a Brew feature ✨').addComponents(
    field('title', 'your idea (short)', TextInputStyle.Short, true, 120, 'a sleep timer'),
    field('text', 'describe it', TextInputStyle.Paragraph, true, 1500),
    field('why', 'why would it help you?', TextInputStyle.Paragraph, false, 800))));
  B.modal('rep', async (i, kind) => {
    const v = k => { try { return i.fields.getTextInputValue(k)?.trim() || ''; } catch { return ''; } };
    const ch = target(i.guild, kind === 'bug' ? 'bug' : 'request');
    if (!ch) return fail(i, 'Reports aren\'t set up yet (the Brew team uses `/brew setup`).');
    const extra = JSON.stringify(kind === 'bug' ? { steps: v('steps'), device: v('device') } : { why: v('why') });
    const r = db.run('INSERT INTO reports (guild, kind, user, title, text, extra, at) VALUES (?, ?, ?, ?, ?, ?, ?)', i.guildId || null, kind === 'bug' ? 'bug' : 'feature', i.user.id, v('title'), v('text'), extra, Date.now());
    const row = db.get('SELECT * FROM reports WHERE id = ?', r.lastInsertRowid);
    let msg;
    if (ch.type === ChannelType.GuildForum) { const th = await ch.threads.create({ name: cut(`#${row.id} ${row.title}`, 95), message: { embeds: [card(row, i.user)], components: buttons(row.id, row.kind) } }); msg = await th.fetchStarterMessage().catch(() => null); }
    else msg = await ch.send({ embeds: [card(row, i.user)], components: buttons(row.id, row.kind) });
    if (msg) db.run('UPDATE reports SET channel = ?, message = ? WHERE id = ?', msg.channelId, msg.id, row.id);
    log.info(`[brew] ${row.kind} #${row.id} from ${i.user.tag}: ${row.title}`);
    ok(i, `Thanks! Your ${row.kind === 'bug' ? 'report' : 'request'} is **#${row.id}**. You'll get a DM when its status changes 🧸`, { ephemeral: true });
  });
  B.button('rep', async (i, id, status) => {
    if (!isOwner(i.user.id) && !i.member?.permissions.has(P.ManageMessages)) return fail(i, 'Only the Brew team can change this.');
    const r = db.get('SELECT * FROM reports WHERE id = ?', +id); if (!r) return fail(i, 'Report not found.');
    r.status = status; db.run('UPDATE reports SET status = ? WHERE id = ?', status, r.id);
    const u = await i.client.users.fetch(r.user).catch(() => null);
    await i.update({ embeds: [card(r, u)], components: buttons(r.id, r.kind) });
    if (u && status !== 'seen') u.send({ embeds: [embed(`Your Brew ${r.kind === 'bug' ? 'bug report' : 'feature request'} **#${r.id} · ${esc(cut(r.title, 100))}** is now: **${STATUS[status][0]} ${STATUS[status][1]}**`, { color: STATUS[status][2] })] }).catch(() => { });
  });
  B.slash(new S().setName('reports').setDescription('Brew reports and requests (team)').setDefaultMemberPermissions(P.ManageMessages)
    .addStringOption(o => o.setName('status').setDescription('Filter').addChoices(...Object.keys(STATUS).map(k => ({ name: STATUS[k][1], value: k }))))
    .addStringOption(o => o.setName('kind').setDescription('Filter').addChoices({ name: 'bugs', value: 'bug' }, { name: 'requests', value: 'feature' })), async i => {
    const st = i.options.getString('status'), k = i.options.getString('kind');
    const rows = db.all(`SELECT * FROM reports WHERE (? IS NULL OR status = ?) AND (? IS NULL OR kind = ?) ORDER BY id DESC LIMIT 20`, st, st, k, k);
    say(i, embed(rows.map(r => `${STATUS[r.status]?.[0] || ''} \`#${r.id}\` ${r.kind === 'bug' ? '🐞' : '✨'} ${r.message ? `[${esc(cut(r.title, 70))}](https://discord.com/channels/${B.client.channels.cache.get(r.channel)?.guildId || '@me'}/${r.channel}/${r.message})` : esc(cut(r.title, 70))} · <@${r.user}> ${ts(r.at)}`).join('\n') || 'Nothing here.', { title: 'Brew reports' }), { ephemeral: true });
  });
  B.cmd('reports', 'reports [status] — Brew bug reports and feature requests', ([st]) => db.all('SELECT * FROM reports WHERE (? IS NULL OR status = ?) ORDER BY id DESC LIMIT 30', st || null, st || null).map(r => `#${r.id} [${r.status}] ${r.kind}: ${r.title} — ${r.user} ${new Date(r.at).toISOString().slice(0, 10)}`).join('\n') || 'no reports');
}
