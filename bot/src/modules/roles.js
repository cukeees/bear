// Self roles: button panels, dropdown panels and reaction roles. Also color roles made on the spot.
import { SlashCommandBuilder as S, PermissionFlagsBits as P, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } from 'discord.js';
import { B } from '../bear.js';
import { db, J } from '../db.js';
import { embed, ok, fail, say, COLOR, chunk } from '../util.js';

// roles: [{ id, emoji, label }]
function components(panel) {
  const roles = J(panel.roles, []);
  if (panel.kind === 'select') {
    return [new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('rp:sel').setPlaceholder('pick your roles').setMinValues(0).setMaxValues(panel.single ? 1 : roles.length)
      .addOptions(roles.map(r => ({ label: r.label.slice(0, 100), value: r.id, ...(r.emoji ? { emoji: r.emoji } : {}) }))))];
  }
  if (panel.kind === 'reaction') return [];
  return chunk(roles.slice(0, 25), 5).map(row => new ActionRowBuilder().addComponents(row.map(r => { const b = new ButtonBuilder().setCustomId('rp:btn:' + r.id).setLabel(r.label.slice(0, 80)).setStyle(ButtonStyle.Secondary); if (r.emoji) b.setEmoji(r.emoji); return b; })));
}
function body(panel) {
  const roles = J(panel.roles, []);
  return embed(roles.map(r => `${r.emoji || '•'} <@&${r.id}>`).join('\n') || '*no roles yet: /rolepanel add*', { title: panel.title || 'pick your roles', color: COLOR.pink, footer: panel.kind === 'reaction' ? 'react to get a role, remove the reaction to lose it' : panel.single ? 'you can have one of these' : 'click again to remove a role' });
}
async function refresh(guild, panel) {
  const ch = guild.channels.cache.get(panel.channel); const msg = await ch?.messages.fetch(panel.message).catch(() => null); if (!msg) return false;
  await msg.edit({ embeds: [body(panel)], components: components(panel) });
  if (panel.kind === 'reaction') for (const r of J(panel.roles, [])) if (r.emoji) await msg.react(r.emoji).catch(() => { });
  return true;
}
async function toggle(member, roleId, single, panelRoles) {
  const role = member.guild.roles.cache.get(roleId); if (!role) return 'That role doesn\'t exist anymore.';
  if (role.position >= member.guild.members.me.roles.highest.position) return 'That role is above mine, so I can\'t give it.';
  if (member.roles.cache.has(roleId)) { await member.roles.remove(roleId, 'self role'); return `Removed ${role}.`; }
  if (single) await member.roles.remove(panelRoles.filter(r => r !== roleId && member.roles.cache.has(r))).catch(() => { });
  await member.roles.add(roleId, 'self role'); return `Gave you ${role}.`;
}
/** a panel with buttons, already filled. roles: [{ id, label, emoji }] */
export async function postPanel(guild, ch, title, roles) {
  const p = { kind: 'buttons', title, single: 0, roles: JSON.stringify(roles.map(r => ({ id: r.id, label: r.label, emoji: r.emoji || null }))) }, m = await ch.send({ embeds: [body(p)], components: components(p) });
  db.run('INSERT INTO rolepanels (message, guild, channel, kind, roles, title, single) VALUES (?, ?, ?, ?, ?, ?, ?)', m.id, guild.id, ch.id, p.kind, p.roles, p.title, 0); return m;
}
const panelOf = id => db.get('SELECT * FROM rolepanels WHERE message = ?', id);

export function register() {
  const msgOpt = o => o.setName('message_id').setDescription('The panel\'s message ID (right-click → Copy Message ID)').setRequired(true);
  B.slash(new S().setName('rolepanel').setDescription('Self-role panels: buttons, a dropdown or reactions').setDefaultMemberPermissions(P.ManageRoles)
    .addSubcommand(s => s.setName('create').setDescription('Post a new panel here').addStringOption(o => o.setName('title').setDescription('Title').setMaxLength(200))
      .addStringOption(o => o.setName('style').setDescription('How people pick').addChoices({ name: 'buttons', value: 'buttons' }, { name: 'dropdown', value: 'select' }, { name: 'reactions', value: 'reaction' }))
      .addBooleanOption(o => o.setName('only_one').setDescription('People can only have one role from this panel')))
    .addSubcommand(s => s.setName('add').setDescription('Add a role to a panel').addStringOption(msgOpt).addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true))
      .addStringOption(o => o.setName('emoji').setDescription('Emoji')).addStringOption(o => o.setName('label').setDescription('Button text (default: role name)').setMaxLength(80)))
    .addSubcommand(s => s.setName('remove').setDescription('Remove a role from a panel').addStringOption(msgOpt).addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true)))
    .addSubcommand(s => s.setName('colors').setDescription('Make color roles and a panel for them in one go')), async i => {
    const sub = i.options.getSubcommand();
    if (sub === 'create') {
      const p = { kind: i.options.getString('style') || 'buttons', roles: '[]', title: i.options.getString('title') || 'pick your roles', single: i.options.getBoolean('only_one') ? 1 : 0 };
      const m = await i.channel.send({ embeds: [body(p)] });
      db.run('INSERT INTO rolepanels (message, guild, channel, kind, roles, title, single) VALUES (?, ?, ?, ?, ?, ?, ?)', m.id, i.guild.id, i.channel.id, p.kind, '[]', p.title, p.single);
      return ok(i, `Panel made. Now add roles: \`/rolepanel add message_id:${m.id}\``, { ephemeral: true });
    }
    if (sub === 'colors') {
      await i.deferReply({ flags: 64 });
      const colors = [['pink', 0xff8fc0, '🌸'], ['cookie', 0xc9a27e, '🍪'], ['cocoa', 0x6b4430, '🤎'], ['red', 0xff5c7a, '❤️'], ['orange', 0xffa45c, '🧡'], ['yellow', 0xffe066, '💛'], ['green', 0x7bd88f, '💚'], ['mint', 0x8ef0d0, '🌿'], ['blue', 0x6ab0ff, '💙'], ['purple', 0xb18cff, '💜'], ['white', 0xf5f5f5, '🤍'], ['black', 0x1f1f1f, '🖤']];
      const roles = [];
      for (const [name, color, emoji] of colors) {
        const r = i.guild.roles.cache.find(x => x.name === name) || await i.guild.roles.create({ name, color, reason: 'color roles', permissions: [] });
        roles.push({ id: r.id, emoji, label: name });
      }
      const p = { kind: 'select', roles: JSON.stringify(roles), title: '🎨 pick a color', single: 1 };
      const m = await i.channel.send({ embeds: [body(p)], components: components(p) });
      db.run('INSERT INTO rolepanels (message, guild, channel, kind, roles, title, single) VALUES (?, ?, ?, ?, ?, ?, ?)', m.id, i.guild.id, i.channel.id, p.kind, p.roles, p.title, 1);
      return ok(i, 'Color roles and their panel are ready. Drag the color roles above the other roles so the colors show.');
    }
    const p = panelOf(i.options.getString('message_id').trim()); if (!p || p.guild !== i.guild.id) return fail(i, 'No panel with that message ID.');
    const r = i.options.getRole('role'), roles = J(p.roles, []);
    if (sub === 'add') {
      if (r.position >= i.guild.members.me.roles.highest.position || r.managed) return fail(i, 'I can\'t give that role.');
      if (roles.length >= 25) return fail(i, 'A panel holds up to 25 roles.');
      if (p.kind === 'reaction' && !i.options.getString('emoji')) return fail(i, 'Reaction panels need an emoji for each role.');
      roles.push({ id: r.id, emoji: i.options.getString('emoji') || null, label: i.options.getString('label') || r.name });
    } else { const k = roles.findIndex(x => x.id === r.id); if (k < 0) return fail(i, 'That role isn\'t on the panel.'); roles.splice(k, 1); }
    p.roles = JSON.stringify(roles); db.run('UPDATE rolepanels SET roles = ? WHERE message = ?', p.roles, p.message);
    (await refresh(i.guild, p)) ? ok(i, 'Panel updated.', { ephemeral: true }) : fail(i, 'I couldn\'t find the panel message anymore.');
  });

  B.button('rp', async (i, kind, roleId) => {
    const p = panelOf(i.message.id); if (!p) return fail(i, 'This panel isn\'t active anymore.');
    say(i, await toggle(i.member, roleId, p.single, J(p.roles, []).map(r => r.id)), { ephemeral: true, color: COLOR.ok });
  });
  B.select('rp', async i => {
    const p = panelOf(i.message.id); if (!p) return fail(i, 'This panel isn\'t active anymore.');
    const all = J(p.roles, []).map(r => r.id).filter(r => i.guild.roles.cache.get(r)?.position < i.guild.members.me.roles.highest.position);
    const want = new Set(i.values), add = all.filter(r => want.has(r) && !i.member.roles.cache.has(r)), rem = all.filter(r => !want.has(r) && i.member.roles.cache.has(r));
    if (rem.length) await i.member.roles.remove(rem, 'self role');
    if (add.length) await i.member.roles.add(add, 'self role');
    say(i, `${add.length ? `Added ${add.map(r => `<@&${r}>`).join(' ')}` : ''}${add.length && rem.length ? '\n' : ''}${rem.length ? `Removed ${rem.map(r => `<@&${r}>`).join(' ')}` : ''}` || 'No changes.', { ephemeral: true, color: COLOR.ok });
  });
  const react = add => async (r, user) => {
    if (user.bot) return; if (r.partial) await r.fetch().catch(() => { });
    const p = panelOf(r.message.id); if (!p || p.kind !== 'reaction') return;
    const roles = J(p.roles, []), key = r.emoji.id ? r.emoji.id : r.emoji.name;
    const hit = roles.find(x => x.emoji && (x.emoji === r.emoji.name || x.emoji.includes(key))); if (!hit) return;
    const m = await r.message.guild.members.fetch(user.id).catch(() => null); if (!m) return;
    if (add) { if (p.single) await m.roles.remove(roles.map(x => x.id).filter(x => x !== hit.id && m.roles.cache.has(x))).catch(() => { }); await m.roles.add(hit.id, 'reaction role').catch(() => { }); }
    else await m.roles.remove(hit.id, 'reaction role').catch(() => { });
  };
  B.on('messageReactionAdd', react(true));
  B.on('messageReactionRemove', react(false));
}
