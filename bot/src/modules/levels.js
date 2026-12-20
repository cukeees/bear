// Levels: XP for chatting (once a minute) and for time in voice, level-up messages, role rewards, rank + leaderboard.
import { SlashCommandBuilder as S, PermissionFlagsBits as P, ChannelType } from 'discord.js';
import { B } from '../bear.js';
import { db, settings, update } from '../db.js';
import { embed, ok, fail, say, fill, num, rand, COLOR } from '../util.js';

export const need = lvl => 5 * lvl * lvl + 50 * lvl + 100; // XP from one level to the next
export function levelOf(xp) { let l = 0; while (xp >= need(l)) { xp -= need(l); l++; } return { level: l, into: xp, next: need(l) }; }
const row = (g, u) => db.get('SELECT * FROM levels WHERE guild = ? AND user = ?', g, u) || { xp: 0, level: 0, msgs: 0, last: 0 };

async function giveXp(member, amount, channel) {
  const g = member.guild, s = settings(g).levels;
  const r = row(g.id, member.id), xp = r.xp + Math.round(amount * (s.multiplier || 1)), { level } = levelOf(xp);
  db.run('INSERT INTO levels (guild, user, xp, level, msgs, last) VALUES (?, ?, ?, ?, 1, ?) ON CONFLICT (guild, user) DO UPDATE SET xp = excluded.xp, level = excluded.level, msgs = msgs + 1, last = excluded.last', g.id, member.id, xp, level, Date.now());
  if (level <= r.level) return;
  // rewards
  const rewards = Object.entries(s.rewards).map(([l, role]) => [+l, role]).sort((a, b) => a[0] - b[0]);
  const earned = rewards.filter(([l]) => l <= level).map(([, role]) => role).filter(x => g.roles.cache.has(x));
  if (earned.length) {
    const keep = s.stack ? earned : earned.slice(-1), drop = s.stack ? [] : earned.slice(0, -1);
    await member.roles.add(keep.filter(x => !member.roles.cache.has(x)), 'level reward').catch(() => { });
    if (drop.length) await member.roles.remove(drop.filter(x => member.roles.cache.has(x))).catch(() => { });
  }
  if (!s.announce) return;
  const target = s.channel ? g.channels.cache.get(s.channel) : channel;
  if (target?.isTextBased()) await target.send({ content: fill(s.message, member, { level }), allowedMentions: { users: [member.id] } }).catch(() => { });
}
function bar(p, n = 14) { const f = Math.round(p * n); return '🟫'.repeat(f) + '⬜'.repeat(n - f); }

export function register() {
  B.on('messageCreate', async m => {
    if (!m.guild || m.author.bot || !m.member) return;
    const s = settings(m.guild).levels; if (!s.enabled) return;
    if (s.ignoreChannels.includes(m.channelId) || s.ignoreRoles.some(r => m.member.roles.cache.has(r))) return;
    const r = row(m.guild.id, m.author.id);
    if (Date.now() - r.last < 60e3) { db.run('UPDATE levels SET msgs = msgs + 1 WHERE guild = ? AND user = ?', m.guild.id, m.author.id); return; }
    await giveXp(m.member, rand(15, 25), m.channel);
  });
  // voice: 10 XP a minute for people who aren't alone, muted-and-deafened, or AFK
  B.every(60e3, async () => {
    for (const g of B.client.guilds.cache.values()) {
      const s = settings(g).levels; if (!s.enabled || !s.voiceXp) continue;
      for (const st of g.voiceStates.cache.values()) {
        if (!st.channel || st.member?.user.bot || st.selfDeaf || st.serverDeaf || st.channelId === g.afkChannelId) continue;
        if (st.channel.members.filter(x => !x.user.bot).size < 2) continue;
        await giveXp(st.member, 10, null);
      }
    }
  }, 'voice xp');

  B.slash(new S().setName('rank').setDescription('Your level (or someone else\'s)').addUserOption(o => o.setName('user').setDescription('Who')), async i => {
    const u = i.options.getUser('user') || i.user, r = row(i.guild.id, u.id), l = levelOf(r.xp);
    const pos = db.get('SELECT COUNT(*) + 1 AS n FROM levels WHERE guild = ? AND xp > ?', i.guild.id, r.xp).n;
    say(i, embed(`**Level ${l.level}** · rank #${pos}\n${bar(l.into / l.next)}\n${num(l.into)} / ${num(l.next)} XP · ${num(r.xp)} total · ${num(r.msgs)} messages`, { author: { name: u.username, iconURL: u.displayAvatarURL() }, color: COLOR.pink }));
  });
  B.slash(new S().setName('leaderboard').setDescription('Top members').addStringOption(o => o.setName('by').setDescription('Sort by').addChoices({ name: 'levels', value: 'xp' }, { name: 'cookies (economy)', value: 'money' }, { name: 'messages', value: 'msgs' }, { name: 'invites', value: 'invites' })), async i => {
    const by = i.options.getString('by') || 'xp';
    let rows;
    if (by === 'money') rows = db.all('SELECT user, wallet + bank AS v FROM econ WHERE guild = ? ORDER BY v DESC LIMIT 10', i.guild.id);
    else if (by === 'invites') rows = db.all('SELECT inviter AS user, COUNT(*) AS v FROM invites WHERE guild = ? AND inviter IS NOT NULL GROUP BY inviter ORDER BY v DESC LIMIT 10', i.guild.id);
    else rows = db.all(`SELECT user, ${by} AS v, level FROM levels WHERE guild = ? ORDER BY ${by} DESC LIMIT 10`, i.guild.id);
    const medal = ['🥇', '🥈', '🥉'], cur = settings(i.guild).economy.currency;
    say(i, embed(rows.map((r, k) => `${medal[k] || `\`${k + 1}.\``} <@${r.user}> · ${by === 'xp' ? `level ${r.level} (${num(r.v)} XP)` : by === 'money' ? `${num(r.v)} ${cur}` : by === 'invites' ? `${r.v} invites` : `${num(r.v)} messages`}`).join('\n') || 'Nobody yet.', { title: `🏆 ${i.guild.name}` }));
  });
  B.slash(new S().setName('levels').setDescription('Level settings').setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand(s => s.setName('toggle').setDescription('Levels on or off').addBooleanOption(o => o.setName('on').setDescription('On').setRequired(true)))
    .addSubcommand(s => s.setName('channel').setDescription('Where level-ups are announced (empty = same channel)').addChannelOption(o => o.setName('channel').setDescription('Channel').addChannelTypes(ChannelType.GuildText)))
    .addSubcommand(s => s.setName('message').setDescription('Level-up message ({user} {level})').addStringOption(o => o.setName('text').setDescription('Text').setRequired(true).setMaxLength(500)))
    .addSubcommand(s => s.setName('announce').setDescription('Announce level-ups at all').addBooleanOption(o => o.setName('on').setDescription('On').setRequired(true)))
    .addSubcommand(s => s.setName('reward').setDescription('Give a role at a level').addIntegerOption(o => o.setName('level').setDescription('Level').setRequired(true).setMinValue(1).setMaxValue(500)).addRoleOption(o => o.setName('role').setDescription('Role (empty = remove the reward)')))
    .addSubcommand(s => s.setName('rewards').setDescription('List role rewards'))
    .addSubcommand(s => s.setName('multiplier').setDescription('XP multiplier (e.g. 2 for double XP)').addNumberOption(o => o.setName('x').setDescription('Multiplier').setRequired(true).setMinValue(0).setMaxValue(10)))
    .addSubcommand(s => s.setName('ignore').setDescription('No XP in a channel').addChannelOption(o => o.setName('channel').setDescription('Channel').setRequired(true)))
    .addSubcommand(s => s.setName('set').setDescription('Set someone\'s level').addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)).addIntegerOption(o => o.setName('level').setDescription('Level').setRequired(true).setMinValue(0).setMaxValue(1000)))
    .addSubcommand(s => s.setName('givexp').setDescription('Give or take XP').addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)).addIntegerOption(o => o.setName('xp').setDescription('Amount (negative takes)').setRequired(true)))
    .addSubcommand(s => s.setName('reset').setDescription('Reset someone (or everyone)').addUserOption(o => o.setName('user').setDescription('Empty = EVERYONE'))), async i => {
    const sub = i.options.getSubcommand();
    const set = (fn, msg) => { update(i.guild, s => fn(s.levels)); return ok(i, msg); };
    if (sub === 'toggle') return set(l => { l.enabled = i.options.getBoolean('on'); }, `Levels are ${i.options.getBoolean('on') ? 'on' : 'off'}.`);
    if (sub === 'channel') return set(l => { l.channel = i.options.getChannel('channel')?.id || null; }, i.options.getChannel('channel') ? `Level-ups go to ${i.options.getChannel('channel')}.` : 'Level-ups show where people chat.');
    if (sub === 'message') return set(l => { l.message = i.options.getString('text'); }, `Level-up message: ${fill(i.options.getString('text'), i.member, { level: 5 })}`);
    if (sub === 'announce') return set(l => { l.announce = i.options.getBoolean('on'); }, `Level-up messages ${i.options.getBoolean('on') ? 'on' : 'off'}.`);
    if (sub === 'multiplier') return set(l => { l.multiplier = i.options.getNumber('x'); }, `XP ×${i.options.getNumber('x')}.`);
    if (sub === 'ignore') return set(l => { const c = i.options.getChannel('channel').id; l.ignoreChannels = l.ignoreChannels.includes(c) ? l.ignoreChannels.filter(x => x !== c) : [...l.ignoreChannels, c]; }, `Toggled XP in ${i.options.getChannel('channel')}.`);
    if (sub === 'reward') { const r = i.options.getRole('role'), lv = i.options.getInteger('level'); if (r && r.position >= i.guild.members.me.roles.highest.position) return fail(i, 'That role is above mine.'); return set(l => { if (r) l.rewards[lv] = r.id; else delete l.rewards[lv]; }, r ? `Level ${lv} → ${r}.` : `Removed the level ${lv} reward.`); }
    if (sub === 'rewards') { const s = settings(i.guild).levels; return say(i, Object.entries(s.rewards).sort((a, b) => a[0] - b[0]).map(([l, r]) => `level **${l}** → <@&${r}>`).join('\n') || 'No rewards yet.', { ephemeral: true }); }
    if (sub === 'set' || sub === 'givexp') {
      const u = i.options.getUser('user'), r = row(i.guild.id, u.id);
      let xp; if (sub === 'set') { xp = 0; for (let k = 0; k < i.options.getInteger('level'); k++) xp += need(k); } else xp = Math.max(0, r.xp + i.options.getInteger('xp'));
      db.run('INSERT INTO levels (guild, user, xp, level) VALUES (?, ?, ?, ?) ON CONFLICT (guild, user) DO UPDATE SET xp = excluded.xp, level = excluded.level', i.guild.id, u.id, xp, levelOf(xp).level);
      return ok(i, `${u} is now level ${levelOf(xp).level} (${num(xp)} XP).`);
    }
    if (sub === 'reset') { const u = i.options.getUser('user'); if (u) db.run('DELETE FROM levels WHERE guild = ? AND user = ?', i.guild.id, u.id); else db.run('DELETE FROM levels WHERE guild = ?', i.guild.id); return ok(i, u ? `Reset ${u}.` : 'Reset everyone\'s levels.'); }
  });
}
