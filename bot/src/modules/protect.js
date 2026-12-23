// /protect: stops a staff member (or a hacked staff account, or a bad bot) who starts deleting channels and roles or banning everyone.
// Off by default. Only the owner of the server can change it, and it isn't part of the normal settings, so nobody else can switch it off.
import { SlashCommandBuilder as S, PermissionFlagsBits as P, AuditLogEvent as E } from 'discord.js';
import { B } from '../bear.js';
import { db } from '../db.js';
import { isOwner } from '../config.js';
import { log } from '../log.js';
import { embed, ok, say, fail, COLOR } from '../util.js';
import { addCase } from './moderation.js';
import { sendModLog } from './logging.js';

const WATCH = { [E.ChannelDelete]: 'deleted channels', [E.RoleDelete]: 'deleted roles', [E.MemberKick]: 'kicked people', [E.MemberBanAdd]: 'banned people', [E.WebhookCreate]: 'made webhooks' };
const POWER = [P.Administrator, P.ManageGuild, P.ManageRoles, P.ManageChannels, P.BanMembers, P.KickMembers, P.ManageWebhooks];
export const protect = g => ({ on: false, limit: 5, trusted: [], ...db.kvGet('protect:' + g.id, {}) });
export function setProtect(guild, userId, v) {
  if (guild.ownerId !== userId && !isOwner(userId)) throw new Error('only the owner of the server can change this');
  const p = { ...protect(guild) }; if (typeof v.on === 'boolean') p.on = v.on; if (v.limit !== undefined) { const n = Math.floor(+v.limit); if (!(n >= 3 && n <= 50)) throw new Error('the limit is a number from 3 to 50'); p.limit = n; } if (Array.isArray(v.trusted)) p.trusted = v.trusted.map(String).filter(x => /^\d{15,22}$/.test(x)).slice(0, 25);
  db.kvSet('protect:' + guild.id, p); log.info(`[protect] ${guild.name}: ${p.on ? `on, ${p.limit} a minute` : 'off'} (${userId})`); return p;
}
const hits = new Map(); // guild:user → times
export function register() {
  B.slash(new S().setName('protect').setDescription('Stop staff or bots that suddenly delete channels or ban everyone (server owner)').setDefaultMemberPermissions(P.Administrator)
    .addSubcommand(s => s.setName('on').setDescription('Turn it on').addIntegerOption(o => o.setName('limit').setDescription('How many deletions, kicks or bans in one minute are too many (default 5)').setMinValue(3).setMaxValue(50)))
    .addSubcommand(s => s.setName('off').setDescription('Turn it off')).addSubcommand(s => s.setName('show').setDescription('Is it on?'))
    .addSubcommand(s => s.setName('trust').setDescription('Someone who is never stopped (again = no longer)').addUserOption(o => o.setName('user').setDescription('Who').setRequired(true))), async i => {
    const sub = i.options.getSubcommand(), p = protect(i.guild), show = p => embed(`${p.on ? `🟢 **On.** Whoever deletes, kicks or bans **${p.limit}** or more times in a minute loses their staff roles. A bot is kicked.` : '⚫ **Off.** `/protect on` turns it on.'}\nNever stopped: you${p.trusted.length ? ', ' + p.trusted.map(x => `<@${x}>`).join(', ') : ''}\n\nbear needs **View Audit Log** and **Manage Roles**, and its role has to be above the staff roles.`, { title: '🛡️ protection' });
    if (sub === 'show') return say(i, show(p), { ephemeral: true });
    try {
      if (sub === 'trust') { const u = i.options.getUser('user').id; return ok(i, `<@${u}> ${setProtect(i.guild, i.user.id, { trusted: p.trusted.includes(u) ? p.trusted.filter(x => x !== u) : [...p.trusted, u] }).trusted.includes(u) ? 'is trusted now' : 'isn\'t trusted anymore'}.`, { ephemeral: true }); }
      const n = setProtect(i.guild, i.user.id, { on: sub === 'on', limit: i.options.getInteger('limit') ?? undefined }), me = i.guild.members.me, miss = [[P.ViewAuditLog, 'View Audit Log'], [P.ManageRoles, 'Manage Roles']].filter(x => !me.permissions.has(x[0])).map(x => x[1]);
      return sub === 'off' ? ok(i, 'Protection is off.', { ephemeral: true }) : say(i, { embeds: [show(n)], content: miss.length ? `⚠️ bear is missing **${miss.join('** and **')}**.` : undefined }, { ephemeral: true });
    } catch (e) { return fail(i, e.message[0].toUpperCase() + e.message.slice(1) + '.'); }
  });
  B.on('guildAuditLogEntryCreate', async (entry, guild) => {
    const what = WATCH[entry.action], u = entry.executorId; if (!what || !u || u === B.client.user.id || u === guild.ownerId) return; const p = protect(guild); if (!p.on || p.trusted.includes(u)) return;
    const k = `${guild.id}:${u}`, now = Date.now(), l = (hits.get(k) || []).filter(t => now - t < 60e3); l.push(now); hits.set(k, l); if (l.length < p.limit) return; hits.delete(k);
    const m = await guild.members.fetch(u).catch(() => null); if (!m) return; const why = `protection: ${what}, ${l.length} actions in a minute`; let did;
    if (m.user.bot) did = await m.kick(why).then(() => 'was kicked', () => 'could NOT be kicked: its role is above bear\'s');
    else { const all = [...m.roles.cache.values()].filter(r => r.id !== guild.id && POWER.some(x => r.permissions.has(x))), can = all.filter(r => !r.managed && r.position < guild.members.me.roles.highest.position); const done = !can.length || await m.roles.remove(can, why).then(() => true, () => false); did = done && can.length === all.length && all.length ? 'lost their staff roles' : 'could NOT be stopped completely: some of their roles are above bear\'s'; }
    log.warn(`[protect] ${guild.name}: ${m.user.tag} ${did} (${why})`); addCase(guild, m.user.bot ? 'kick' : 'protect', u, B.client.user.id, why);
    const e = embed(`🚨 ${m} (\`${m.user.tag}\`) ${did}.\nThey ${what} and did ${l.length} such things within a minute.`, { color: COLOR.bad, title: 'protection', time: true }); sendModLog(guild, e);
    const o = await guild.fetchOwner().catch(() => null); o?.send({ content: `In **${guild.name}**:`, embeds: [e] }).catch(() => { });
  });
  B.every(5 * 60e3, () => { for (const [k, l] of hits) if (Date.now() - l.at(-1) > 60e3) hits.delete(k); }, 'protection');
}
