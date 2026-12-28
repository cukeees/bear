import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
// Tidying up a whole server with a plan. /server check makes a file: roles, channels, who may do what, bear's settings (no
// messages). Someone who knows what they're doing (or an AI) writes a plan from it. /server apply shows what the plan would do,
// and does it only after a click by the owner. /server undo puts everything back. A plan can remove roles and emojis (kept for undo, with everyone who had the role) and channels nobody ever wrote in, but never messages or people.
import { SlashCommandBuilder as S, PermissionFlagsBits as P, PermissionsBitField, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } from 'discord.js';
import { B } from '../bear.js';
import { db, settings, saveSettings } from '../db.js';
import { isOwner } from '../config.js';
import { setSafe } from '../web.js';
import { setLevel, liftLevels } from './levels.js';
import { embed, ok, fail, say, cut, COLOR } from '../util.js';
import { log } from '../log.js';
import { boxed } from '../cards.js';
import { postVerify } from './welcome.js';
import { postTicketPanel } from './tickets.js';
import { postPanel } from './roles.js';

const NAMES = Object.keys(P), STRONG = ['ManageGuild', 'ManageRoles', 'ManageChannels', 'ManageWebhooks', 'BanMembers', 'KickMembers', 'ModerateMembers', 'ManageMessages', 'MentionEveryone', 'ManageGuildExpressions', 'ManageThreads', 'ManageNicknames', 'ViewAuditLog', 'MoveMembers', 'MuteMembers', 'DeafenMembers', 'ManageEvents'];
const names = bits => new PermissionsBitField(bits).toArray(), bad = m => { throw new Error(m); };
const boss = i => i.user.id === i.guild.ownerId || (isOwner(i.user.id) && i.member.permissions.has(P.Administrator));
const TYPE = { 0: 'text', 2: 'voice', 4: 'category', 5: 'news', 13: 'stage', 15: 'forum', 16: 'media' }, MAKE = { text: 0, voice: 2, category: 4 };
const overs = c => [...(c.permissionOverwrites?.cache?.values() || [])].map(o => ({ id: o.id, type: o.type === 1 ? 'member' : 'role', allow: names(o.allow), deny: names(o.deny) }));

const KNOWN = NAMES.reduce((a, k) => a | P[k], 0n), rawOvers = c => [...(c.permissionOverwrites?.cache?.values() || [])].map(o => ({ id: o.id, type: o.type === 1 ? 'member' : 'role', allow: String(o.allow.bitfield), deny: String(o.deny.bitfield) })); // exact, for undo

/* ---- the map ---- */
export async function check(guild) {
  await guild.members.fetch().catch(() => { }); const all = guild.roles.everyone.id, me = guild.members.me, found = [], role = id => guild.roles.cache.get(id);
  const roles = [...guild.roles.cache.values()].sort((a, b) => b.position - a.position).map(r => ({ id: r.id, name: r.name, position: r.position, color: r.hexColor, shown: !!r.hoist, managed: !!r.managed, members: r.members.size, bear_can_change: r.position < me.roles.highest.position, permissions: names(r.permissions) }));
  const chans = [...guild.channels.cache.values()].filter(c => !c.isThread?.()).sort((a, b) => a.rawPosition - b.rawPosition);
  const channels = chans.map(c => {
    const o = overs(c).map(x => ({ ...x, name: x.type === 'role' ? role(x.id)?.name ?? null : guild.members.cache.get(x.id)?.user.username ?? null }));
    for (const x of o) if (!x.name) found.push(`#${c.name}: a rule for ${x.type === 'role' ? 'a role' : 'someone'} that isn't here anymore`); else if (x.type === 'member') found.push(`#${c.name}: a personal rule for ${x.name}`);
    const e = o.find(x => x.id === all); if (e?.allow.some(p => STRONG.includes(p))) found.push(`#${c.name}: @everyone may ${e.allow.filter(p => STRONG.includes(p)).join(', ')}`);
    const p = c.parentId && guild.channels.cache.get(c.parentId), key = l => JSON.stringify(l.filter(x => x.allow.length || x.deny.length).map(x => [x.id, [...x.allow].sort(), [...x.deny].sort()]).sort()); const same = p ? key(overs(c)) === key(overs(p)) : null; if (same === false) found.push(`#${c.name}: other rules than its category "${p.name}"`);
    return { id: c.id, name: c.name, type: TYPE[c.type] || String(c.type), parent: c.parentId || null, position: c.rawPosition, topic: c.topic || null, nsfw: !!c.nsfw, slowmode: c.rateLimitPerUser || 0, same_as_category: same, rules: o };
  });
  const strong = roles.find(r => r.id === all)?.permissions.filter(p => p === 'Administrator' || STRONG.includes(p)) || []; if (strong.length) found.unshift(`@everyone may ${strong.join(', ')} in the whole server`);
  for (const r of roles) if (!r.managed && r.permissions.includes('Administrator')) found.push(`@${r.name} (${r.members}) is Administrator`);
  for (const r of roles) if (!r.managed && r.id !== all && !r.members) found.push(`@${r.name}: nobody has it`);
  const emojis = [...(guild.emojis?.cache?.values() || [])].map(e => ({ id: e.id, name: e.name, animated: !!e.animated, managed: !!e.managed })), stickers = [...(guild.stickers?.cache?.values() || [])].map(x => ({ id: x.id, name: x.name }));
  const ob = await guild.fetchOnboarding?.().catch(() => null), onboarding = ob ? { enabled: ob.enabled, channels: [...ob.defaultChannels.keys()], prompts: [...ob.prompts.values()].map(p => ({ title: p.title, single: p.singleSelect, required: p.required, options: [...p.options.values()].map(o => ({ title: o.title, description: o.description, emoji: o.emoji?.name || null, roles: [...o.roles.keys()], channels: [...o.channels.keys()] })) })) } : null;
  const s = structuredClone(settings(guild)); delete s.persistRoles;
  return { found, map: { bear_map: 1, server: { id: guild.id, name: guild.name, members: guild.memberCount, bots: [...guild.members.cache.values()].filter(m => m.user.bot).map(m => ({ id: m.id, name: m.user.username, roles: [...m.roles.cache.values()].filter(r => r.id !== all).map(r => r.name) })), rules_channel: guild.rulesChannelId || null, afk_channel: guild.afkChannelId || null, bear: { top_role: me.roles.highest.name, administrator: me.permissions.has(P.Administrator) } }, found, roles, channels, emojis, stickers, onboarding, features: guild.features || [], bear_settings: s } };
}

/* ---- the plan ---- */
// "name:barista": a role or channel by its name, for things an earlier plan made (their ids aren't in the map yet). Only when exactly one has it.
const flat = x => String(x).normalize('NFKC').trim().toLowerCase();
function named(guild, v) { if (typeof v !== 'string' || !v.startsWith('name:')) return v; const n = flat(v.slice(5)), l = [...guild.roles.cache.values(), ...guild.channels.cache.values()].filter(x => flat(x.name) === n); return l.length === 1 ? l[0].id : v; }
const isRef = v => typeof v === 'string' && /^@[a-z0-9_-]{1,40}$/.test(v);
export function readPlan(guild, actor, plan) {
  if (plan?.bear_plan !== 1 || !Array.isArray(plan.ops)) bad('That isn\'t a plan for bear.'); if (plan.server !== guild.id) bad('That plan is for another server.'); if (!plan.ops.length || plan.ops.length > 400) bad('A plan has 1 to 400 steps.');
  const gone = [], empty = [], lost = [], fresh = [], stick = [], noise = [], redo = [];
  const refs = {}, lines = [], warn = [], me = guild.members.me, everyone = guild.roles.everyone.id, trial = structuredClone(settings(guild)); let n = 0;
  const str = (v, max, what) => typeof v === 'string' && v.length >= 1 && v.length <= max ? v : bad(`step ${n}: ${what} isn't right`);
  const role = id => refs[id]?.kind === 'role' ? refs[id] : guild.roles.cache.get(named(guild, id)) || bad(`step ${n}: no role ${cut(String(id), 30)}`), chan = id => refs[id]?.kind === 'channel' ? refs[id] : guild.channels.cache.get(named(guild, id)) || bad(`step ${n}: no channel ${cut(String(id), 30)}`);
  const mine = r => { if (!r.kind && r.position >= me.roles.highest.position) bad(`step ${n}: @${r.name} is above bear. Move bear's role higher first`); return r; };
  const perms = (l, who) => { if (!Array.isArray(l) || l.some(p => !NAMES.includes(p))) bad(`step ${n}: ${cut(String((l || []).find?.(p => !NAMES.includes(p))), 40)} isn't a permission`); if (l.includes('Administrator')) bad(`step ${n}: a plan can't give Administrator`); const s = l.filter(p => STRONG.includes(p)); if (s.length && who.id === everyone) bad(`step ${n}: @everyone can't get ${s.join(', ')}`); return l; };
  const colour = v => /^#[0-9a-f]{6}$/i.test(v) ? v : bad(`step ${n}: ${cut(String(v), 20)} isn't a colour`), newRef = (r, kind, name) => { if (!isRef(r) || refs[r]) bad(`step ${n}: ref isn't right`); refs[r] = { kind, name, id: r }; };
  const gains = (r, now, next) => { const g = next.filter(p => STRONG.includes(p) && !now.includes(p)); if (g.length) warn.push(`@${r.name} gets ${g.join(', ')}`); };
  for (const o of plan.ops) {
    n++; if (!o || typeof o !== 'object') bad(`step ${n} isn't right`);
    if (o.do === 'rules') {
      const c = chan(o.channel); if (!Array.isArray(o.set) || o.set.length > 60) bad(`step ${n}: set isn't right`);
      const seen = new Set(); for (const x of o.set) { if (seen.has(x.id)) bad(`step ${n}: ${x.id} twice`); seen.add(x.id); const w = x.type === 'member' ? guild.members.cache.get(x.id) || bad(`step ${n}: no member ${cut(String(x.id), 30)}`) : role(x.id); const was = c.kind ? [] : overs(c).find(y => y.id === x.id)?.allow || [], a = perms(x.allow || [], w); perms((x.deny || []).filter(p => p !== 'Administrator'), {}); const g = a.filter(p => STRONG.includes(p) && !was.includes(p)); if (g.length) warn.push(`${w.name ? '@' + w.name : 'someone'} gets ${g.join(', ')} in #${c.name}`); }
      const view = o.set.find(x => x.id === everyone)?.deny?.includes('ViewChannel'); lines.push(`🔐 **#${c.name}**: ${view ? 'hidden, except for ' + (o.set.filter(x => (x.allow || []).includes('ViewChannel')).map(x => x.type === 'member' ? 'someone' : '@' + role(x.id).name).join(', ') || 'nobody') : o.set.length ? `${o.set.length} rule${o.set.length > 1 ? 's' : ''}` : 'no own rules'}`);
    } else if (o.do === 'role') {
      const r = mine(role(o.id)), ch = []; if (o.name !== undefined && r.id !== everyone) { str(o.name, 100, 'name'); ch.push(`name "${o.name}"`); } if (o.color !== undefined) { colour(o.color); ch.push(o.color); } if (o.color2) { colour(o.color2); if (has(guild, 'ENHANCED_ROLE_COLORS')) ch.push(`fades into ${o.color2}`); else { delete o.color2; ch.push('one colour (two need more boosts)'); } } if (o.shown !== undefined) ch.push(o.shown ? 'shown separately' : 'not shown separately');
      if (o.permissions !== undefined) { perms(o.permissions, r); const now = r.kind ? [] : names(r.permissions); gains(r, now, o.permissions); const less = now.filter(p => !o.permissions.includes(p)), more = o.permissions.filter(p => !now.includes(p)); if (less.length) ch.push(`loses ${less.join(', ')}`); if (more.length) ch.push(`gets ${more.join(', ')}`); } if (!ch.length) continue; lines.push(`🎭 **@${r.name}**: ${ch.join(' · ')}`);
    } else if (o.do === 'channel') {
      const c = chan(o.id), ch = []; if (o.name !== undefined) { str(o.name, 100, 'name'); ch.push(`name "${o.name}"`); } if (o.topic !== undefined) { if (o.topic !== null) str(o.topic, 1024, 'topic'); ch.push('topic'); } if (o.slowmode !== undefined) { if (!(o.slowmode >= 0 && o.slowmode <= 21600)) bad(`step ${n}: slowmode`); ch.push(`slowmode ${o.slowmode}s`); } if (o.parent !== undefined) ch.push(o.parent ? `into "${chan(o.parent).name}"` : 'out of its category'); if (ch.length) lines.push(`#️⃣ **#${c.name}**: ${ch.join(' · ')}`);
    } else if (o.do === 'new-role') { str(o.name, 100, 'name'); if (o.color !== undefined) colour(o.color); newRef(o.ref, 'role', o.name); perms(o.permissions || [], {}); gains(refs[o.ref], [], o.permissions || []); lines.push(`➕ role **@${o.name}**`); }
    else if (o.do === 'new-channel') { str(o.name, 100, 'name'); if (!Object.hasOwn(MAKE, o.type)) bad(`step ${n}: type is text, voice or category`); if (o.parent) chan(o.parent); if (o.topic !== undefined && o.topic !== null) str(o.topic, 1024, 'topic'); newRef(o.ref, 'channel', o.name); lines.push(`➕ ${o.type} **#${o.name}** (hidden until its rules are set)`); }
    else if (o.do === 'role-order' || o.do === 'channel-order') { if (!Array.isArray(o.ids) || !o.ids.length || o.ids.length > 250 || new Set(o.ids).size !== o.ids.length) bad(`step ${n}: ids isn't right`); for (const id of o.ids) o.do === 'role-order' ? mine(role(id)) : chan(id); lines.push(o.do === 'role-order' ? `↕️ order of ${o.ids.length} roles` : `↕️ order of ${o.ids.length} channels`); }
    else if (o.do === 'setting') { const flat = JSON.stringify(o.value ?? null), miss = JSON.stringify(byName(guild, o.value) ?? null).match(/"name:([^"]+)"/); if (miss) bad(`step ${n}: no role or channel called ${cut(miss[1], 40)}`); if (!/"@[a-z0-9_-]+"/.test(flat)) setSafe(guild, actor, trial, str(o.path, 80, 'path'), byName(guild, o.value)); else str(o.path, 80, 'path'); lines.push(`🧸 bear: \`${o.path}\` → ${cut(flat, 90)}`); }
    else if (o.do === 'delete-role') { const r = mine(role(o.id)); if (r.kind || r.managed || r.id === everyone) bad(`step ${n}: @${r.name} can't be removed`); gone.push(`@${r.name} (${r.members.size})`); }
    else if (o.do === 'delete-channel') { const c = chan(o.id); if (c.kind || ![0, 2].includes(c.type)) bad(`step ${n}: that channel can't go`); empty.push('#' + c.name); }
    else if (o.do === 'post') { const c = chan(o.channel); if (!SIGNS.includes(o.sign)) bad(`step ${n}: sign`); if (o.text) str(o.text, 3000, 'text'); if (o.with !== undefined && !['verify', 'ticket', 'roles'].includes(o.with)) bad(`step ${n}: with`); if (o.with === 'roles') { if (!Array.isArray(o.roles) || !o.roles.length || o.roles.length > 25) bad(`step ${n}: roles`); for (const x of o.roles) { const q = mine(role(x.id)); str(x.label, 80, 'label'); if (q.managed || (!q.kind && names(q.permissions).some(y => STRONG.includes(y) || y === 'Administrator'))) bad(`step ${n}: @${q.name} can't be on a panel`); } } lines.push(`📌 **#${c.name}**: the "${o.sign}" picture${o.text ? ' with a text' : ''}${o.with ? { verify: ', and the verify button', ticket: ', and the ticket button', roles: `, and ${o.roles?.length} role buttons` }[o.with] : ''}`); }
    else if (o.do === 'delete-emoji') lost.push(guild.emojis.cache.get(o.id) || bad(`step ${n}: no emoji ${cut(String(o.id), 30)}`));
    else if (o.do === 'new-emoji') { if (!/^\w{2,32}$/.test(o.name)) bad(`step ${n}: emoji name`); picture(o.data) || bad(`step ${n}: the picture of ${o.name} isn't right`); fresh.push(o.name); }
    else if (o.do === 'new-sticker' || o.do === 'new-sound') { const k = o.do === 'new-sticker' ? 'stickers' : 'sounds'; if (!Object.hasOwn(KIT[k], String(o.name))) bad(`step ${n}: bear has no ${cut(String(o.name), 30)}`); if (o.replace != null && (k !== 'stickers' || guild.stickers.cache.get(String(o.replace))?.name !== 'bear ' + o.name)) bad(`step ${n}: that isn't bear's sticker`); (k === 'stickers' ? o.replace ? redo : stick : noise).push(o.name); }
    else if (o.do === 'role-icon') { const r = mine(role(o.id)); if (!KIT.roles.some(x => x[0] === o.icon)) bad(`step ${n}: bear has no such icon`); if (!has(guild, 'ROLE_ICONS')) bad('Role icons need boost level 2.'); lines.push(`🖼️ **@${r.name}** gets the ${o.icon} icon`); }
    else if (o.do === 'server-picture') { const w = (Object.hasOwn(PICS, String(o.what)) && PICS[o.what]) || bad(`step ${n}: what is icon, banner or splash`); if (o.what === 'icon' && !Object.hasOwn(ICONS, String(o.icon))) bad(`step ${n}: bear has no such icon`); if (w.needs && !has(guild, w.needs)) bad(`This server can't have ${w.name} yet, it needs more boosts.`); lines.push(`🖼️ ${w.name}: ${o.what === 'icon' ? ICONS[o.icon][0] : w.text}${guild[o.what] ? ' (the old one is kept for undo)' : ''}`); }
    else if (o.do === 'give-role') { const r = mine(role(o.role)); if (r.managed) bad(`step ${n}: @${r.name} belongs to a bot`); if (o.to !== 'everyone') { if (!Array.isArray(o.to) || !o.to.length) bad(`step ${n}: to isn't right`); o.to.forEach(role); } const p = r.kind ? plan.ops.find(x => x.ref === o.role)?.permissions || [] : names(r.permissions); if (p.some(x => STRONG.includes(x) || x === 'Administrator')) bad(`step ${n}: @${r.name} is a staff role, a plan can't hand it out`); lines.push(`🙋 **@${r.name}** for ${o.to === 'everyone' ? 'everyone who is here now' : 'everyone with ' + o.to.map(x => '@' + role(x).name).join(' or ')}`); }
    else if (o.do === 'onboarding') { if (o.prompts !== undefined) { if (!Array.isArray(o.prompts) || o.prompts.length > 15) bad(`step ${n}: prompts`); for (const p of o.prompts) { str(p.title, 100, 'title'); if (!Array.isArray(p.options) || !p.options.length || p.options.length > 50) bad(`step ${n}: options`); for (const x of p.options) { str(x.title, 50, 'option'); for (const y of x.roles || []) { const r = mine(role(y)); if (!r.kind && names(r.permissions).some(q => STRONG.includes(q) || q === 'Administrator')) bad(`step ${n}: @${r.name} is a staff role`); } (x.channels || []).forEach(chan); } } } (o.channels || []).forEach(chan); lines.push(`🚪 Discord's own onboarding: ${o.enabled === undefined ? 'changed' : o.enabled ? 'on' : 'off'}${o.prompts ? ` · ${o.prompts.length} question${o.prompts.length === 1 ? '' : 's'}` : ''}`); }
    else if (o.do === 'levels-from-roles') lines.push('⭐ levels from the level roles people already have');
    else bad(`step ${n}: bear doesn't know "${cut(String(o.do), 30)}"`);
  }
  if (noise.length) lines.unshift(`🔊 ${noise.length} new sounds: ${noise.join(', ')}`); if (stick.length) lines.unshift(`🌟 ${stick.length} new stickers: ${stick.join(', ')}`); if (redo.length) lines.unshift(`✨ ${redo.length} stickers get their new drawing: ${redo.join(', ')}`);
  if (fresh.length) lines.unshift(`😀 ${fresh.length} new emojis: ${fresh.join(', ')}`); if (lost.length) lines.unshift(`🗑️ **${lost.length} emojis go:** ${lost.map(e => `<${e.animated ? 'a' : ''}:${e.name}:${e.id}>`).join(' ')}`); if (empty.length) lines.unshift(`🗑️ **${empty.length} channels go, if nobody ever wrote in them:** ${empty.join(', ')}`); if (gone.length) lines.unshift(`🗑️ **${gone.length} roles go** (people who have them): ${gone.join(', ')}`);
  return { ops: plan.ops, lines, removes: gone.length + lost.length + empty.length, warn: [...new Set(warn)] };
}

function picture(d) { if (typeof d !== 'string' || d.length > 360e3 || !/^[A-Za-z0-9+/]+=*$/.test(d)) return null; const b = Buffer.from(d, 'base64'); return b.length <= 262144 && (b.subarray(0, 4).toString('hex') === '89504e47' || b.subarray(0, 4).toString('latin1') === 'GIF8') ? b : null; }
async function onboard(guild, o, map) {
  const e = { reason: 'server plan' }; if (o.enabled !== undefined) e.enabled = !!o.enabled; if (o.channels) e.defaultChannels = o.channels.map(map);
  if (o.prompts) e.prompts = o.prompts.map(p => ({ title: p.title, singleSelect: !!p.single, required: !!p.required, inOnboarding: true, type: 0, options: p.options.map(x => ({ title: x.title, description: x.description || null, emoji: x.emoji || undefined, roles: (x.roles || []).map(map), channels: (x.channels || []).map(map) })) })); await guild.editOnboarding(e);
}
const deep = (v, refs) => isRef(v) && refs[v] ? refs[v] : Array.isArray(v) ? v.map(x => deep(x, refs)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [refs[k] || k, deep(x, refs)])) : v;
const bits = l => new PermissionsBitField(typeof l === 'string' ? BigInt(l) : l || []), tint = r => ({ primaryColor: r.colors?.primaryColor ?? parseInt(r.hexColor.slice(1), 16), ...(r.colors?.secondaryColor != null ? { secondaryColor: r.colors.secondaryColor } : {}), ...(r.colors?.tertiaryColor != null ? { tertiaryColor: r.colors.tertiaryColor } : {}) });
const setRules = (c, l) => c.permissionOverwrites.set(l.map(x => ({ id: x.id, type: x.type === 'member' ? 1 : 0, allow: bits(x.allow), deny: bits(x.deny) })), 'server plan');
export async function applyPlan(guild, actor, ops, tell = async () => { }) {
  const refs = {}, back = [], failed = [], id = v => refs[v] || named(guild, v), why = 'server plan'; let done = 0;
  back.push({ do: 'settings', data: structuredClone(settings(guild)) });
  const all = [...db.kvGet('undo:' + guild.id, []), { at: Date.now(), by: actor.id, back }].slice(-8), keep = () => db.kvSet('undo:' + guild.id, all); keep(); // also there when bear stops halfway
  for (const [k, o] of ops.entries()) {
    try {
      if (o.do === 'rules') { const c = guild.channels.cache.get(id(o.channel)), was = rawOvers(c); await setRules(c, o.set.map(x => ({ ...x, id: id(x.id) }))); back.push({ do: 'rules', channel: c.id, set: was }); }
      else if (o.do === 'role') { const r = guild.roles.cache.get(id(o.id)), was = { do: 'role', id: r.id, name: r.name, colors: tint(r), hoist: !!r.hoist, permissions: String(r.permissions.bitfield) }, e = { reason: why }; if (o.name !== undefined && r.id !== guild.id) e.name = o.name; if (o.color !== undefined) e.colors = { primaryColor: o.color, ...(o.color2 ? { secondaryColor: o.color2 } : {}) }; if (o.shown !== undefined) e.hoist = !!o.shown; if (o.permissions !== undefined) e.permissions = new PermissionsBitField(bits(o.permissions).bitfield | (r.permissions.bitfield & ~KNOWN)); await r.edit(e); back.push(was); }
      else if (o.do === 'channel') { const c = guild.channels.cache.get(id(o.id)), was = { do: 'channel', id: c.id, name: c.name, topic: c.topic ?? null, slowmode: c.rateLimitPerUser || 0, parent: c.parentId || null, keys: ['name', 'topic', 'slowmode', 'parent'].filter(x => o[x] !== undefined) }, e = { reason: why }; if (o.name !== undefined) e.name = o.name; if (o.topic !== undefined) e.topic = o.topic; if (o.slowmode !== undefined) e.rateLimitPerUser = o.slowmode; if (o.parent !== undefined) { e.parent = o.parent ? id(o.parent) : null; e.lockPermissions = false; } await c.edit(e); back.push(was); }
      else if (o.do === 'new-role') { const r = await guild.roles.create({ name: o.name, colors: { primaryColor: o.color || '#000000' }, hoist: !!o.shown, permissions: bits(o.permissions), reason: why }); refs[o.ref] = r.id; back.push({ do: 'made-role', id: r.id }); }
      else if (o.do === 'new-channel') { const c = await guild.channels.create({ name: o.name, type: MAKE[o.type], parent: o.parent ? id(o.parent) : undefined, topic: o.topic, reason: why, permissionOverwrites: [{ id: guild.id, deny: [P.ViewChannel] }, { id: guild.members.me.id, allow: [P.ViewChannel, P.SendMessages, P.Connect] }] }); refs[o.ref] = c.id; back.push({ do: 'made-channel', id: c.id }); }
      else if (o.do === 'role-order') { const list = o.ids.map(x => guild.roles.cache.get(id(x))), was = list.map(r => ({ role: r.id, position: r.position })), slots = was.map(x => x.position).sort((a, b) => b - a); await guild.roles.setPositions(list.map((r, n) => ({ role: r.id, position: slots[n] }))); back.push({ do: 'role-order', was }); } // first = highest
      else if (o.do === 'channel-order') { const list = o.ids.map(x => guild.channels.cache.get(id(x))), was = list.map(c => ({ channel: c.id, position: c.rawPosition })); await guild.channels.setPositions(list.map((c, n) => ({ channel: c.id, position: n }))); back.push({ do: 'channel-order', was }); }
      else if (o.do === 'setting') { const s = structuredClone(settings(guild)); setSafe(guild, actor, s, o.path, byName(guild, deep(o.value, refs))); saveSettings(guild, s); }
      else if (o.do === 'delete-role') { const r = guild.roles.cache.get(o.id), was = { do: 'gone-role', id: r.id, name: r.name, colors: tint(r), hoist: !!r.hoist, mentionable: !!r.mentionable, position: r.position, permissions: String(r.permissions.bitfield), members: [...r.members.keys()], channels: [...guild.channels.cache.values()].map(c => [c.id, rawOvers(c).find(x => x.id === r.id)]).filter(x => x[1]) }; await r.delete(why); back.push(was); }
      else if (o.do === 'delete-channel') {
        const c = guild.channels.cache.get(id(o.id)); if (c.type === 0 && (await c.messages.fetch({ limit: 1 })).size) bad(`#${c.name} has messages, so it stays`);
        const was = { do: 'gone-channel', name: c.name, type: c.type, topic: c.topic || null, parent: c.parentId || null, position: c.rawPosition, slowmode: c.rateLimitPerUser || 0, set: rawOvers(c) }; await c.delete(why); back.push(was);
      }
      else if (o.do === 'post') { const c = guild.channels.cache.get(id(o.channel)); back.push(await post(guild, c, { ...o, text: o.text?.replace(/\{#([^}]+)\}/g, (_, x) => { const h = guild.channels.cache.get(id(/^\d+$|^@/.test(x) ? x : 'name:' + x)); return h ? `<#${h.id}>` : '#' + x; }), roles: o.roles?.map(x => ({ ...x, id: id(x.id) })) })); }
      else if (o.do === 'delete-emoji') { const e = guild.emojis.cache.get(o.id), q = await fetch(`https://cdn.discordapp.com/emojis/${e.id}.${e.animated ? 'gif' : 'png'}`, { signal: AbortSignal.timeout(15e3) }); if (!q.ok) bad('couldn\'t save the picture first, so it stays'); const was = { do: 'gone-emoji', name: e.name, data: Buffer.from(await q.arrayBuffer()).toString('base64') }; await e.delete(why); back.push(was); }
      else if (o.do === 'new-emoji') { const e = await guild.emojis.create({ attachment: picture(o.data), name: o.name, reason: why }); back.push({ do: 'made-emoji', id: e.id }); const m = db.kvGet('emotes:' + guild.id, {}); m[e.id] = mark(o.data); db.kvSet('emotes:' + guild.id, m); }
      else if (o.do === 'new-sticker') {
        const old = o.replace ? guild.stickers.cache.get(o.replace) : null, was = old && { do: 'gone-sticker', name: o.name, data: await kept(old.url) }, make = file => guild.stickers.create({ file, name: 'bear ' + o.name, tags: KIT.stickers[o.name], description: 'made by bear', reason: why });
        if (old) { await old.delete(why); back.push(was); } // the place has to be free first; the old drawing is kept for undo
        const x = await make(kitFile(`stickers/${o.name}.png`)).catch(async e => { if (was?.data) { await make(Buffer.from(was.data, 'base64')).then(() => back.pop(), () => { }); } throw e; }); back.push({ do: 'made-sticker', id: x.id }); const m = db.kvGet('stickers:' + guild.id, {}); m[x.id] = mark(fs.readFileSync(kitFile(`stickers/${o.name}.png`))); db.kvSet('stickers:' + guild.id, m);
      }
      else if (o.do === 'new-sound') { const x = await guild.soundboardSounds.create({ file: kitFile(`sounds/${o.name}.mp3`), contentType: 'audio/mpeg', name: o.name.replace(/-/g, ' '), emojiName: KIT.sounds[o.name], volume: 1, reason: why }); back.push({ do: 'made-sound', id: x.soundId }); }
      else if (o.do === 'role-icon') { const r = guild.roles.cache.get(id(o.id)), was = { do: 'had-icon', id: r.id, data: await kept(r.iconURL?.({ extension: 'png', size: 128 })), emoji: r.unicodeEmoji || null }; await r.edit({ icon: fs.readFileSync(kitFile(`roles/${o.icon}.png`)), unicodeEmoji: null, reason: why }); back.push(was); }
      else if (o.do === 'server-picture') { const was = { do: 'had-picture', what: o.what, data: await kept(o.what === 'icon' ? guild.iconURL?.({ size: 1024 }) : o.what === 'banner' ? guild.bannerURL?.({ size: 1024 }) : guild.splashURL?.({ size: 1024 })) }; await guild.edit({ [o.what]: fs.readFileSync(kitFile(o.what === 'icon' ? `server/${o.icon}.${has(guild, 'ANIMATED_ICON') ? 'gif' : 'png'}` : PICS[o.what].file)), reason: why }); back.push(was); }
      else if (o.do === 'give-role') { const r = id(o.role), from = o.to === 'everyone' ? null : o.to.map(id), who = [...guild.members.cache.values()].filter(m => !m.user.bot && !m.roles.cache.has(r) && (!from || from.some(x => m.roles.cache.has(x)))), got = []; back.push({ do: 'gave-role', role: r, got }); for (const m of who) { await m.roles.add(r, why); got.push(m.id); if (got.length % 20 === 0) await tell(k + 1).catch(() => { }); } }
      else if (o.do === 'onboarding') { const b = await guild.fetchOnboarding(), was = { do: 'onboarding', enabled: b.enabled, channels: [...b.defaultChannels.keys()], prompts: [...b.prompts.values()].map(p => ({ title: p.title, single: p.singleSelect, required: p.required, options: [...p.options.values()].map(x => ({ title: x.title, description: x.description, emoji: x.emoji?.id || x.emoji?.name || null, roles: [...x.roles.keys()], channels: [...x.channels.keys()] })) })) }; await onboard(guild, o, id); back.push(was); }
      else if (o.do === 'levels-from-roles') { const l = await liftLevels(guild); back.push({ do: 'levels', was: l.was }); }
      done++;
    } catch (e) { failed.push(`step ${k + 1} (${o.do}): ${e.message}`); log.warn(`[server] step ${k + 1}:`, e.message); }
    if (k % 4 === 3) { keep(); await tell(k + 1).catch(() => { }); }
  }
  keep(); return { done, failed };
}
// a sign that stays: a moving picture, a text, maybe buttons. Always the last thing in its channel: signsDown() brings it back down after people wrote.
// Used again in the same channel, the old one goes
const SIGNS = ['start', 'roles', 'music', 'help', 'commands', 'photos', 'gifts'], SILENT = 4096;
const flatParts = m => JSON.stringify(m.components?.map(y => y.toJSON?.() ?? y) || []);
export const isSign = m => new RegExp(`/(?:${SIGNS.join('|')})\\.gif`).test(flatParts(m)); // bear doesn't react to its own signs
const drop = async (c, ids) => { for (const m of ids || []) { await c?.messages.fetch(m).then(x => x.delete()).catch(() => { }); db.run('DELETE FROM rolepanels WHERE message = ?', m); } };
export const live = { view: null }; // regulars.js: the list of who is listening, it hangs under a sign and moves with it
const liveOf = g => db.kvGet('live:' + g.id, null), busySigns = new Set();
async function post(guild, c, o, quiet) {
  const key = `signs:${guild.id}`, spot = c.id + ':' + o.sign, ids = [], ch = quiet ? { id: c.id, guild, send: p => c.send({ ...p, flags: Number(p.flags || 0) | SILENT }) } : c;
  try {
    ids.push((await ch.send(boxed(o.text || '\u200b', new AttachmentBuilder(kitFile(`signs/${o.sign}.gif`), { name: o.sign + '.gif' }), { top: true }))).id);
    if (o.with === 'verify') ids.push((await postVerify(ch)).id); if (o.with === 'ticket') ids.push((await postTicketPanel(ch)).id); if (o.with === 'roles') ids.push((await postPanel(guild, ch, o.title || 'pick your roles', o.roles)).id);
    if (o.live && live.view) { const v = live.view(guild), m = await ch.send(v).catch(() => ch.send(live.view(guild, false))); ids.push(m.id); db.kvSet('live:' + guild.id, { channel: c.id, message: m.id }); }
  } catch (e) { await drop(c, ids); throw e; } // half a sign helps nobody: the old one stays
  const all = db.kvGet(key, {}), before = all[spot]; all[spot] = ids; db.kvSet(key, all); await drop(c, before); // the new one is there before the old one goes
  if (o.with === 'verify' && !quiet) { // bear's older verify messages in this channel would only confuse people
    const old = await c.messages.fetch({ limit: 50 }).catch(() => null); for (const x of old?.values?.() || []) if (x.author?.id === guild.members.me.id && !ids.includes(x.id) && /"custom_?id":"verify"/i.test(flatParts(x))) await x.delete().catch(() => { });
  }
  return { do: 'posted', channel: c.id, spot, ids };
}
// what a sign that hangs somewhere says and has, read from the messages themselves
function readSign(sign, all, lid) {
  const ms = all.filter(m => m.id !== lid);
  const say_ = l => { for (const x of l || []) { if (x.type === 10) return x.content; const y = x.components && say_(x.components); if (y) return y; } return ''; }, o = { sign, text: say_(JSON.parse(flatParts(ms[0]))) };
  if (all.length > ms.length) o.live = true;
  if (ms[1]) { const p = db.get('SELECT * FROM rolepanels WHERE message = ?', ms[1].id), t = flatParts(ms[1]); if (p) Object.assign(o, { with: 'roles', title: p.title, roles: JSON.parse(p.roles) }); else if (/"custom_?id":"verify"/i.test(t)) o.with = 'verify'; else if (/"custom_?id":"tk:/i.test(t)) o.with = 'ticket'; else return null; }
  return o;
}
/** the list needs a place: under the sign of that channel, or under a new one */
export async function signWithLive(g, c, sign, text) {
  if (busySigns.has(g.id)) return; busySigns.add(g.id);
  try {
    const at = Object.entries(db.kvGet('signs:' + g.id, {})).find(([k]) => k.startsWith(c.id + ':')); let o = null;
    if (at) { const ms = []; for (const x of at[1]) { const m = await c.messages.fetch(x).catch(() => null); if (m) ms.push(m); } if (ms.length && isSign(ms[0])) o = readSign(at[0].split(':')[1], ms, liveOf(g)?.message); }
    await post(g, c, { ...(o || { sign, text }), live: true }, true);
  } finally { busySigns.delete(g.id); }
}
export async function dropLive(g) {
  const s = liveOf(g); if (!s) return; await drop(g.channels.cache.get(s.channel), [s.message]); db.kvSet('live:' + g.id, null);
  const a = db.kvGet('signs:' + g.id, {}); for (const k of Object.keys(a)) a[k] = a[k].filter(x => x !== s.message); db.kvSet('signs:' + g.id, a);
}
const moved = new Map(), HOUR = 3600e3, CALM = 5 * 60e3;
/** signs back to the bottom: at most once an hour in each channel, without a notification, and never in the middle of a conversation */
export async function signsDown(now = Date.now()) {
  let n = 0; for (const g of B.client.guilds.cache.values()) {
    if (running.has(g.id) || busySigns.has(g.id)) continue; busySigns.add(g.id); const lid = liveOf(g)?.message; try {
    for (const [spot, ids] of Object.entries(db.kvGet('signs:' + g.id, {}))) try {
      if (now - (moved.get(spot) || 0) < HOUR - 60e3) continue; const [cid, sign] = spot.split(':'), c = g.channels.cache.get(cid); if (!c || !SIGNS.includes(sign)) continue;
      const last = [...(await c.messages.fetch({ limit: 10 })).values()].sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? 1 : -1)), me = B.client.user.id;
      for (const m of last) if (m.type === 6 && m.author?.id === me) { await m.delete().catch(() => { }); last.splice(last.indexOf(m), 1); } // "bear pinned a message"
      if (!last.length || ids.includes(last[0].id)) continue; if (now - (last[0].createdTimestamp || 0) < CALM) continue; // people are talking: the next look is in ten minutes
      const ms = []; let gone = false; for (const x of ids) { const m = await c.messages.fetch(x).catch(e => { if (e?.code === 10008) gone = gone || x !== lid; else throw e; }); if (m) ms.push(m); }
      if (gone) { const a = db.kvGet('signs:' + g.id, {}); delete a[spot]; db.kvSet('signs:' + g.id, a); continue; } // somebody deleted it on purpose: it doesn't come back
      const o = readSign(sign, ms, lid); if (!o) continue; await post(g, c, o, true); moved.set(spot, now); n++;
    } catch (e) { moved.set(spot, now); log.warn('[signs]', e.message); }
    } finally { busySigns.delete(g.id); }
  }
  return n;
}
const deep2 = (v, m) => typeof v === 'string' ? m[v] || v : Array.isArray(v) ? v.map(x => deep2(x, m)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [m[k] || k, deep2(x, m)])) : v;
export async function undo(guild) {
  const all = db.kvGet('undo:' + guild.id, []), last = all.pop(); if (!last) return null; const failed = [], again = {}, now = x => again[x] || x; let done = 0;
  const back = last.back.reverse(); // removed roles come back first: the other steps need them
  for (const o of [...back.filter(x => x.do === 'gone-role'), ...back.filter(x => x.do !== 'gone-role')]) try {
    const c = () => guild.channels.cache.get(o.channel || o.id), r = () => guild.roles.cache.get(now(o.id));
    if (o.do === 'rules') { if (c()) await setRules(c(), o.set.map(x => ({ ...x, id: now(x.id) })).filter(x => x.type === 'member' || guild.roles.cache.has(x.id))); }
    else if (o.do === 'role') { if (r()) await r().edit({ ...(o.id === guild.id ? {} : { name: o.name, colors: o.colors, hoist: o.hoist }), permissions: bits(o.permissions), reason: 'undo' }); }
    else if (o.do === 'channel') { const e = { reason: 'undo' }; for (const k of o.keys) { if (k === 'slowmode') e.rateLimitPerUser = o.slowmode; else if (k === 'parent') { e.parent = o.parent; e.lockPermissions = false; } else e[k] = o[k]; } await c()?.edit(e); }
    else if (o.do === 'gone-role') { const n = await guild.roles.create({ name: o.name, colors: o.colors, hoist: o.hoist, mentionable: o.mentionable, permissions: bits(o.permissions), reason: 'undo' }); again[o.id] = n.id; await guild.roles.setPositions([{ role: n.id, position: o.position }]).catch(() => { }); for (const [cid, x] of o.channels) { const ch = guild.channels.cache.get(cid); if (ch) await setRules(ch, [...rawOvers(ch).filter(y => y.id !== n.id), { ...x, id: n.id }]); } for (const m of o.members) await guild.members.cache.get(m)?.roles.add(n.id, 'undo').catch(() => { }); }
    else if (o.do === 'gone-emoji') await guild.emojis.create({ attachment: Buffer.from(o.data, 'base64'), name: o.name, reason: 'undo' }); else if (o.do === 'made-emoji') await guild.emojis.cache.get(o.id)?.delete('undo');
    else if (o.do === 'gone-channel') { const n = await guild.channels.create({ name: o.name, type: o.type, topic: o.topic || undefined, parent: guild.channels.cache.has(o.parent) ? o.parent : undefined, rateLimitPerUser: o.slowmode || undefined, reason: 'undo' }); await setRules(n, o.set.filter(x => x.type === 'member' || guild.roles.cache.has(x.id))); await n.setPosition?.(o.position).catch(() => { }); }
    else if (o.do === 'posted') { const a = db.kvGet('signs:' + guild.id, {}); await drop(guild.channels.cache.get(o.channel), [...new Set([...o.ids, ...(a[o.spot] || [])])]); // it may have moved down since
      delete a[o.spot]; db.kvSet('signs:' + guild.id, a); }
    else if (o.do === 'made-sticker') await guild.stickers.cache.get(o.id)?.delete('undo'); else if (o.do === 'gone-sticker') { if (o.data) await guild.stickers.create({ file: Buffer.from(o.data, 'base64'), name: 'bear ' + o.name, tags: KIT.stickers[o.name], description: 'made by bear', reason: 'undo' }); } else if (o.do === 'made-sound') await guild.soundboardSounds.delete(o.id, 'undo');
    else if (o.do === 'had-icon') await r()?.edit({ icon: o.data ? Buffer.from(o.data, 'base64') : null, ...(o.emoji ? { unicodeEmoji: o.emoji } : {}), reason: 'undo' }); else if (o.do === 'had-picture') await guild.edit({ [o.what]: o.data ? Buffer.from(o.data, 'base64') : null, reason: 'undo' });
    else if (o.do === 'gave-role') { for (const m of o.got) await guild.members.cache.get(m)?.roles.remove(o.role, 'undo').catch(() => { }); } else if (o.do === 'onboarding') await onboard(guild, o, now);
    else if (o.do === 'made-role') await r()?.delete('undo'); else if (o.do === 'made-channel') await c()?.delete('undo');
    else if (o.do === 'role-order') await guild.roles.setPositions(o.was.map(x => ({ ...x, role: now(x.role) })).filter(x => guild.roles.cache.has(x.role))); else if (o.do === 'channel-order') await guild.channels.setPositions(o.was.filter(x => guild.channels.cache.has(x.channel)));
    else if (o.do === 'settings') saveSettings(guild, deep2(o.data, again)); else if (o.do === 'levels') for (const [u, xp] of o.was) setLevel(guild.id, u, { xp });
    done++;
  } catch (e) { failed.push(`${o.do}: ${e.message}`); }
  db.kvSet('undo:' + guild.id, all); return { done, failed, at: last.at };
}

const mark = d => crypto.createHash('sha1').update(d).digest('hex').slice(0, 12); // which drawing an emote is, so a newer one can take its place
const PACK = new URL('../../assets/emotes/', import.meta.url), ROOM = [50, 100, 150, 250];
const byName = (guild, v) => typeof v === 'string' ? named(guild, v) : Array.isArray(v) ? v.map(x => byName(guild, x)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [named(guild, k), byName(guild, x)])) : v;
/** the steps for bear's own emotes: only new ones, only as many as the server has room for */
export function emoteOps(guild, replace) {
  const here = [...guild.emojis.cache.values()], files = fs.readdirSync(PACK).filter(f => /^\w+\.(png|gif)$/.test(f)).sort(), known = db.kvGet('emotes:' + guild.id, {});
  const pack = new Map(files.map(f => [f.slice(0, -4), { kind: f.slice(-3), data: fs.readFileSync(new URL(f, PACK)).toString('base64') }])), same = e => pack.has(e.name) && known[e.id] === mark(pack.get(e.name).data);
  const old = here.filter(e => !e.managed && !same(e) && (replace || pack.has(e.name))), stay = here.filter(e => !e.managed && !old.includes(e)), max = ROOM[guild.premiumTier] || 50, free = { png: max - stay.filter(e => !e.animated).length, gif: max - stay.filter(e => e.animated).length }, ops = old.map(e => ({ do: 'delete-emoji', id: e.id })); let full = 0;
  for (const [name, x] of pack) { if (stay.some(e => e.name === name)) continue; if (free[x.kind]-- <= 0) { full++; continue; } ops.push({ do: 'new-emoji', name, data: x.data }); }
  return { ops, full };
}
/* ---- stickers, sounds, role icons, banner ---- */
const KITDIR = new URL('../../assets/kit/', import.meta.url), kitFile = f => fileURLToPath(new URL(f, KITDIR)), has = (g, f) => (g.features || []).includes(f);
const KIT = {
  stickers: { hi: '👋', love: '❤️', sip: '☕', vibe: '🎧', cry: '😭', lol: '😂', night: '🌙', rage: '😡', gg: '🎉', bath: '🛁', ow: '😱', hug: '🤗', popcorn: '🍿', party: '🥳', nope: '🙅', pls: '🥺' },
  sounds: { 'cafe-bell': '🛎️', 'cookie-crunch': '🍪', bonk: '🔨', slurp: '🥤', 'ta-da': '🎺', 'sad-trombone': '😢', 'level-up': '⭐', 'music-box': '🎶', boing: '🐸', magic: '✨', womp: '💥', 'record-scratch': '💿', 'drum-roll': '🥁', pop: '🫧' },
  roles: [['retired', /retired/i], ['sugar', /sugar/i], ['cinnamon', /cinnamon/i], ['caramel', /caramel/i], ['cocoa', /cocoa|chocolate/i], ['cherry', /cherry/i], ['honey', /honey/i], ['barista', /barista/i], ['bestie', /bestie/i], ['artist', /artist/i], ['birthday', /birthday|bday/i], ['sprinkles', /sprinkle/i], ['regular', /^regular/i], ['crown', /^(owner|founder)$/i]],
};
// bear's pictures for the server itself: [what it is, the months it fits]
const ICONS = { cafe: ['bear, pink café', []], winter: ['bear in the snow', [12, 1]], vinyl: ['bear on a record', []], cookie: ['the cookie', []], night: ['sleepy bear at night', []], love: ['bear in love', [2]], spring: ['bear in spring', [3, 4, 5]], summer: ['bear with sunglasses', [6, 7, 8]], spooky: ['spooky bear', [10]] };
const PICS = { icon: { name: 'the server picture', text: '' }, banner: { name: 'the server banner', needs: 'BANNER', file: 'banner.gif', text: 'bear\'s café in the snow' }, splash: { name: 'the invite background', needs: 'INVITE_SPLASH', file: 'splash.png', text: 'bear\'s café, big' } };
async function kept(url) { if (!url) return null; const q = await fetch(url, { signal: AbortSignal.timeout(20e3) }); if (!q.ok) bad('couldn\'t save the old picture first, so it stays'); const b = Buffer.from(await q.arrayBuffer()); if (b.length > 8e6) bad('the old picture is too big to keep for undo, so it stays'); return b.toString('base64'); }
/** the steps for one part of the kit: only what isn't here yet, only what there is room for */
export function kitOps(guild, what) {
  const tier = guild.premiumTier || 0, ops = []; let full = 0;
  if (what === 'stickers') { const have = [...guild.stickers.cache.values()]; let room = [5, 15, 30, 60][tier] - have.length; for (const name of Object.keys(KIT.stickers)) { const old = have.find(x => x.name === 'bear ' + name); if (old) { if (db.kvGet('stickers:' + guild.id, {})[old.id] !== mark(fs.readFileSync(kitFile(`stickers/${name}.png`)))) ops.push({ do: 'new-sticker', name, replace: old.id }); continue; } if (room-- <= 0) { full++; continue; } ops.push({ do: 'new-sticker', name }); } }
  if (what === 'sounds') { const have = [...(guild.soundboardSounds?.cache?.values() || [])], names = new Set(have.map(x => x.name)); let room = [8, 24, 36, 48][tier] - have.length; for (const name of Object.keys(KIT.sounds)) { if (names.has(name.replace(/-/g, ' '))) continue; if (room-- <= 0) { full++; continue; } ops.push({ do: 'new-sound', name }); } }
  if (what === 'icons') { if (!has(guild, 'ROLE_ICONS')) bad('Role icons need boost level 2.'); const top = guild.members.me.roles.highest.position; for (const r of [...guild.roles.cache.values()].sort((a, b) => b.position - a.position)) { if (r.icon || r.unicodeEmoji || r.position >= top || /ping/i.test(r.name) || r.id === guild.id || (r.managed && !r.tags?.premiumSubscriberRole)) continue; const k = KIT.roles.find(x => x[1].test(r.name.normalize('NFKC'))); if (k) ops.push({ do: 'role-icon', id: r.id, icon: k[0] }); } }
  if (what === 'banner' || what === 'splash') ops.push({ do: 'server-picture', what });
  return { ops, full };
}
/* ---- pictures to pick from, asked for or brought by bear when a season starts ---- */
const seasonal = d => Object.keys(ICONS).filter(k => ICONS[k][1].includes(d.getMonth() + 1));
async function choices(guild, first = []) {
  const all = [...new Set([...first, ...Object.keys(ICONS)])], btn = k => new ButtonBuilder().setCustomId(`srvpic:${guild.id}:${k}`).setLabel(`${Object.keys(ICONS).indexOf(k) + 1} · ${k}`).setStyle(first.includes(k) ? ButtonStyle.Success : ButtonStyle.Secondary), rows = [];
  for (let k = 0; k < all.length; k += 5) rows.push(new ActionRowBuilder().addComponents(all.slice(k, k + 5).map(btn))); rows.at(-1).addComponents(new ButtonBuilder().setCustomId(`srvpic:${guild.id}:no`).setLabel('keep it').setStyle(ButtonStyle.Danger));
  return { embeds: [embed(`${first.length ? `a new season, a new look for **${guild.name}**? these fit right now: ${first.map(k => `**${k}**`).join(', ')}.\n` : `pictures for **${guild.name}**. `}press one and it's the server picture${has(guild, 'ANIMATED_ICON') ? ', they all move' : ''}.\n-# nothing changes until you press. \`/server undo\` brings the old one back.`, { title: 'pick a look', image: 'attachment://server.png' })], files: [new AttachmentBuilder(kitFile('server.png'), { name: 'server.png' })], components: rows };
}
/** when a season starts bear writes the owner once, with options. It never changes anything by itself */
export async function ideas(now = new Date()) {
  const fit = seasonal(now); if (!fit.length) return 0; let n = 0;
  for (const g of B.client.guilds.cache.values()) {
    const k = 'ideas:' + g.id, s = db.kvGet(k, {}), tag = fit.join() + (now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear()); if (s.off || s.last === tag) continue; if (!db.kvGet('undo:' + g.id, []).length && !isOwner(g.ownerId)) continue; // only servers bear takes care of
    db.kvSet(k, { ...s, last: tag }); const o = await B.client.users.fetch(g.ownerId).catch(() => null); if (o && await o.send(await choices(g, fit)).then(() => true, () => false)) n++;
  }
  return n;
}
const waiting = new Map(), running = new Set();
const end = (r, t) => embed(`${r.failed.length ? '⚠️' : '✅'} ${t}${r.failed.length ? `\n\n**didn't work (${r.failed.length}):**\n${cut(r.failed.join('\n'), 1500)}` : ''}`, { color: r.failed.length ? COLOR.pink : COLOR.ok });
export function register() {
  B.slash(new S().setName('server').setDescription('Tidy up the whole server with a plan (owner only)').setDefaultMemberPermissions(P.Administrator)
    .addSubcommand(s => s.setName('check').setDescription('Look at all roles, channels and permissions, and make a file of it'))
    .addSubcommand(s => s.setName('apply').setDescription('Show what a plan would change, then do it').addAttachmentOption(o => o.setName('file').setDescription('The plan (.json)').setRequired(true)))
    .addSubcommand(s => s.setName('emotes').setDescription('Add bear\'s own 100 emotes to this server').addBooleanOption(o => o.setName('remove_old').setDescription('Remove all the emotes that are here now first')))
    .addSubcommand(s => s.setName('extras').setDescription('Add bear\'s stickers, soundboard sounds, role icons or a banner').addStringOption(o => o.setName('what').setDescription('What to add').setRequired(true).addChoices({ name: '16 moving stickers', value: 'stickers' }, { name: '14 soundboard sounds', value: 'sounds' }, { name: 'icons for the roles', value: 'icons' }, { name: 'server banner (moving)', value: 'banner' }, { name: 'invite background', value: 'splash' })))
    .addSubcommand(s => s.setName('picture').setDescription('See nine pictures for the server and pick one'))
    .addSubcommand(s => s.setName('ideas').setDescription('Should bear bring you new looks for the server on its own?').addBooleanOption(o => o.setName('on').setDescription('Yes or no').setRequired(true)))
    .addSubcommand(s => s.setName('undo').setDescription('Put everything back the way it was before the last plan')), async i => {
    if (!boss(i)) return fail(i, 'Only the owner of the server can do that.'); const sub = i.options.getSubcommand(); await i.deferReply({ flags: 64 });
    if (sub === 'check') {
      const { found, map } = await check(i.guild); const file = new AttachmentBuilder(Buffer.from(JSON.stringify(map, null, 1)), { name: 'server-map.json' });
      return say(i, { embeds: [embed(`**${map.roles.length}** roles · **${map.channels.length}** channels\n\n${found.length ? `**worth a look (${found.length})**\n${cut(found.map(x => '• ' + x).join('\n'), 2600)}` : 'Nothing odd found.'}\n\n-# The file has roles, channels, permissions and bear's settings. No messages.`, { title: 'server check' })], files: [file] });
    }
    if (sub === 'ideas') { const on = i.options.getBoolean('on'); db.kvSet('ideas:' + i.guild.id, { ...db.kvGet('ideas:' + i.guild.id, {}), off: !on }); return ok(i, on ? 'With every season bear writes you a message with pictures to pick from. Nothing changes until you press one.' : 'bear keeps its ideas to itself.'); }
    if (sub === 'picture') return say(i, await choices(i.guild));
    if (running.has(i.guild.id)) return fail(i, 'A plan is running right now.');
    if (sub === 'undo') { running.add(i.guild.id); try { const r = await undo(i.guild); return r ? say(i, end(r, 'Everything is back the way it was before the last plan.')) : fail(i, 'There is nothing to undo.'); } finally { running.delete(i.guild.id); } }
    const f = sub === 'apply' ? i.options.getAttachment('file') : null; if (f?.size > 9e6) return fail(i, 'That file is too big for a plan.'); let note = '';
    try {
      let plan, look = null; if (sub === 'extras') {
        const what = i.options.getString('what'); if (what === 'stickers') await i.guild.stickers.fetch().catch(() => { }); if (what === 'sounds') await i.guild.soundboardSounds?.fetch().catch(() => { }); if (what === 'icons') await i.guild.roles.fetch?.().catch(() => { });
        const e = kitOps(i.guild, what); if (!e.ops.length) return fail(i, e.full ? `There is no room for more ${what} here.` : what === 'icons' ? 'No role here fits one of bear\'s icons, or they all have one already.' : `All of bear's ${what} are already here.`);
        plan = { bear_plan: 1, server: i.guild.id, ops: e.ops }; note = e.full ? `⚠️ **${e.full} don't fit** in the free places.\n` : ''; const f0 = { banner: 'banner.gif', splash: 'splash.png', stickers: 'stickers.png', icons: 'icons.png' }[what]; if (f0) look = f0;
      } else if (sub === 'emotes') { await i.guild.emojis.fetch().catch(() => { }); const e = emoteOps(i.guild, !!i.options.getBoolean('remove_old')); if (!e.ops.length) return fail(i, e.full ? 'There is no room for more emotes here. `remove_old: True` makes room.' : 'All of bear\'s emotes are already here.'); plan = { bear_plan: 1, server: i.guild.id, ops: e.ops }; note = `${e.full ? `⚠️ **${e.full} emotes don't fit.** \`remove_old: True\` makes room.\n` : ''}Discord only takes a few emotes at a time, so this can take up to an hour or more. Leave bear running.\n`; }
      else { await i.guild.members.fetch().catch(() => { }); plan = JSON.parse(await (await fetch(f.url, { signal: AbortSignal.timeout(15e3) })).text()); }
      const r = readPlan(i.guild, i.member, plan), id = Math.random().toString(36).slice(2, 10);
      waiting.set(id, { ops: plan.ops, user: i.user.id, guild: i.guild.id, at: Date.now() }); for (const [k, v] of waiting) if (Date.now() - v.at > 14 * 60e3) waiting.delete(k);
      let list = '', shown = 0; for (const l0 of r.lines) { const l = cut(l0, 1500); if (list.length + l.length > 2300) break; list += l + '\n'; shown++; }
      const pic = look && fs.existsSync(new URL(look, KITDIR)) ? new AttachmentBuilder(kitFile(look), { name: look }) : null;
      return say(i, { embeds: [embed(`${r.warn.length ? `⚠️ **stronger rights**\n${cut(r.warn.map(x => '• ' + x).join('\n'), 700)}\n\n` : ''}${list}${shown < r.lines.length ? `…and ${r.lines.length - shown} more (all of them are in the file next to this)\n` : ''}\n${note}-# Nothing has changed yet. \`/server undo\` takes it back afterwards.`, { title: `the plan · ${plan.ops.length} changes`, image: pic ? 'attachment://' + look : null })],
        ...(shown < r.lines.length || pic ? { files: [...(pic ? [pic] : []), ...(shown < r.lines.length ? [new AttachmentBuilder(Buffer.from([...r.warn.map(x => '! ' + x), ...r.lines].join('\n')), { name: 'all-changes.txt' })] : [])] } : {}),
        components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`srv:go:${id}`).setLabel('do it').setStyle(r.removes ? ButtonStyle.Danger : ButtonStyle.Success), new ButtonBuilder().setCustomId(`srv:no:${id}`).setLabel('cancel').setStyle(ButtonStyle.Secondary))] });
    } catch (e) { return fail(i, e instanceof SyntaxError ? 'That file isn\'t a plan.' : e.message); }
  });
  // a picture was pushed, here or in the message bear sent on its own
  B.button('srvpic', async (i, gid, icon) => {
    const g = B.client.guilds.cache.get(gid), m = g && await g.members.fetch(i.user.id).catch(() => null); if (!m || !(i.user.id === g.ownerId || (isOwner(i.user.id) && m.permissions.has(P.Administrator)))) return fail(i, 'Only the owner of the server can do that.');
    if (icon === 'no') return i.update({ embeds: [embed('Okay, it stays the way it is 🧸')], components: [], files: [], attachments: [] }); if (!Object.hasOwn(ICONS, String(icon))) return; if (running.has(gid)) return fail(i, 'A plan is running right now.');
    running.add(gid); try { await i.deferUpdate(); const r = await applyPlan(g, m, [{ do: 'server-picture', what: 'icon', icon }]); await i.editReply({ embeds: [end(r, `**${g.name}** has a new picture: ${ICONS[icon][0]}. \`/server undo\` brings the old one back.`)], components: [], files: [], attachments: [] }); } finally { running.delete(gid); }
  });
  B.every(10 * 60e3, () => signsDown(), 'signs'); B.every(6 * 3600e3, () => ideas(), 'ideas'); setTimeout(() => ideas().catch(() => { }), 10 * 60e3).unref?.();
  B.button('srv', async (i, what, id) => {
    const w = waiting.get(id); if (!boss(i) || (w && w.user !== i.user.id)) return fail(i, 'Only the owner of the server can do that.'); waiting.delete(id);
    if (what === 'no') return i.update({ embeds: [embed('Cancelled. Nothing was changed.')], components: [], files: [], attachments: [] });
    if (!w || w.guild !== i.guild.id || Date.now() - w.at > 14 * 60e3) return i.update({ embeds: [embed('That took too long. Use the command again.')], components: [], attachments: [] });
    if (running.has(i.guild.id)) return fail(i, 'A plan is running right now.'); running.add(i.guild.id);
    try {
      await i.update({ embeds: [embed(`working on it… 0 of ${w.ops.length}`)], components: [], files: [], attachments: [] }); readPlan(i.guild, i.member, { bear_plan: 1, server: i.guild.id, ops: w.ops }); // things may have changed in the meantime
      const r = await applyPlan(i.guild, i.member, w.ops, k => i.editReply({ embeds: [embed(`working on it… ${k} of ${w.ops.length}`)] })); const fin = { embeds: [end(r, `Done: **${r.done}** of ${w.ops.length} steps. \`/server undo\` takes it back.`)], components: [] }; await i.editReply(fin).catch(() => i.user.send(fin).catch(() => { })); // the reply is gone after 15 minutes
    } catch (e) { await i.editReply({ embeds: [embed(`❌ ${e.message}`, { color: COLOR.bad })], components: [] }).catch(() => { }); } finally { running.delete(i.guild.id); }
  });
}
