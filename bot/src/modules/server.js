import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
// Tidying up a whole server with a plan. /server check makes a file: roles, channels, who may do what, bear's settings (no
// messages). Someone who knows what they're doing (or an AI) writes a plan from it. /server apply shows what the plan would do,
// and does it only after a click by the owner. /server undo puts everything back. A plan can remove roles and emojis (kept for undo, with everyone who had the role), but never channels, messages or people.
import { SlashCommandBuilder as S, PermissionFlagsBits as P, PermissionsBitField, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } from 'discord.js';
import { B } from '../bear.js';
import { db, settings, saveSettings } from '../db.js';
import { isOwner } from '../config.js';
import { setSafe } from '../web.js';
import { setLevel, liftLevels } from './levels.js';
import { embed, ok, fail, say, cut, COLOR } from '../util.js';
import { log } from '../log.js';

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
const isRef = v => typeof v === 'string' && /^@[a-z0-9_-]{1,40}$/.test(v);
export function readPlan(guild, actor, plan) {
  if (plan?.bear_plan !== 1 || !Array.isArray(plan.ops)) bad('That isn\'t a plan for bear.'); if (plan.server !== guild.id) bad('That plan is for another server.'); if (!plan.ops.length || plan.ops.length > 400) bad('A plan has 1 to 400 steps.');
  const gone = [], lost = [], fresh = [], stick = [], noise = [];
  const refs = {}, lines = [], warn = [], me = guild.members.me, everyone = guild.roles.everyone.id, trial = structuredClone(settings(guild)); let n = 0;
  const str = (v, max, what) => typeof v === 'string' && v.length >= 1 && v.length <= max ? v : bad(`step ${n}: ${what} isn't right`);
  const role = id => refs[id]?.kind === 'role' ? refs[id] : guild.roles.cache.get(id) || bad(`step ${n}: no role ${cut(String(id), 30)}`), chan = id => refs[id]?.kind === 'channel' ? refs[id] : guild.channels.cache.get(id) || bad(`step ${n}: no channel ${cut(String(id), 30)}`);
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
      const r = mine(role(o.id)), ch = []; if (o.name !== undefined && r.id !== everyone) { str(o.name, 100, 'name'); ch.push(`name "${o.name}"`); } if (o.color !== undefined) { colour(o.color); ch.push(o.color); } if (o.shown !== undefined) ch.push(o.shown ? 'shown separately' : 'not shown separately');
      if (o.permissions !== undefined) { perms(o.permissions, r); const now = r.kind ? [] : names(r.permissions); gains(r, now, o.permissions); const less = now.filter(p => !o.permissions.includes(p)), more = o.permissions.filter(p => !now.includes(p)); if (less.length) ch.push(`loses ${less.join(', ')}`); if (more.length) ch.push(`gets ${more.join(', ')}`); } if (!ch.length) continue; lines.push(`🎭 **@${r.name}**: ${ch.join(' · ')}`);
    } else if (o.do === 'channel') {
      const c = chan(o.id), ch = []; if (o.name !== undefined) { str(o.name, 100, 'name'); ch.push(`name "${o.name}"`); } if (o.topic !== undefined) { if (o.topic !== null) str(o.topic, 1024, 'topic'); ch.push('topic'); } if (o.slowmode !== undefined) { if (!(o.slowmode >= 0 && o.slowmode <= 21600)) bad(`step ${n}: slowmode`); ch.push(`slowmode ${o.slowmode}s`); } if (o.parent !== undefined) ch.push(o.parent ? `into "${chan(o.parent).name}"` : 'out of its category'); if (ch.length) lines.push(`#️⃣ **#${c.name}**: ${ch.join(' · ')}`);
    } else if (o.do === 'new-role') { str(o.name, 100, 'name'); if (o.color !== undefined) colour(o.color); newRef(o.ref, 'role', o.name); perms(o.permissions || [], {}); gains(refs[o.ref], [], o.permissions || []); lines.push(`➕ role **@${o.name}**`); }
    else if (o.do === 'new-channel') { str(o.name, 100, 'name'); if (!Object.hasOwn(MAKE, o.type)) bad(`step ${n}: type is text, voice or category`); if (o.parent) chan(o.parent); newRef(o.ref, 'channel', o.name); lines.push(`➕ ${o.type} **#${o.name}** (hidden until its rules are set)`); }
    else if (o.do === 'role-order' || o.do === 'channel-order') { if (!Array.isArray(o.ids) || !o.ids.length || o.ids.length > 250 || new Set(o.ids).size !== o.ids.length) bad(`step ${n}: ids isn't right`); for (const id of o.ids) o.do === 'role-order' ? mine(role(id)) : chan(id); lines.push(o.do === 'role-order' ? `↕️ order of ${o.ids.length} roles` : `↕️ order of ${o.ids.length} channels`); }
    else if (o.do === 'setting') { const flat = JSON.stringify(o.value ?? null); if (!/"@[a-z0-9_-]+"/.test(flat)) setSafe(guild, actor, trial, str(o.path, 80, 'path'), o.value); else str(o.path, 80, 'path'); lines.push(`🧸 bear: \`${o.path}\` → ${cut(flat, 90)}`); }
    else if (o.do === 'delete-role') { const r = mine(role(o.id)); if (r.kind || r.managed || r.id === everyone) bad(`step ${n}: @${r.name} can't be removed`); gone.push(`@${r.name} (${r.members.size})`); }
    else if (o.do === 'delete-emoji') lost.push(guild.emojis.cache.get(o.id) || bad(`step ${n}: no emoji ${cut(String(o.id), 30)}`));
    else if (o.do === 'new-emoji') { if (!/^\w{2,32}$/.test(o.name)) bad(`step ${n}: emoji name`); picture(o.data) || bad(`step ${n}: the picture of ${o.name} isn't right`); fresh.push(o.name); }
    else if (o.do === 'new-sticker' || o.do === 'new-sound') { const k = o.do === 'new-sticker' ? 'stickers' : 'sounds'; if (!Object.hasOwn(KIT[k], String(o.name))) bad(`step ${n}: bear has no ${cut(String(o.name), 30)}`); (k === 'stickers' ? stick : noise).push(o.name); }
    else if (o.do === 'role-icon') { const r = mine(role(o.id)); if (!KIT.roles.some(x => x[0] === o.icon)) bad(`step ${n}: bear has no such icon`); if (!has(guild, 'ROLE_ICONS')) bad('Role icons need boost level 2.'); lines.push(`🖼️ **@${r.name}** gets the ${o.icon} icon`); }
    else if (o.do === 'server-picture') { const w = (Object.hasOwn(PICS, String(o.what)) && PICS[o.what]) || bad(`step ${n}: what is banner or splash`); if (!has(guild, w.needs)) bad(`This server can't have ${w.name} yet, it needs more boosts.`); lines.push(`🖼️ ${w.name}: ${w.text}${guild[o.what] ? ' (the old one is kept for undo)' : ''}`); }
    else if (o.do === 'give-role') { const r = mine(role(o.role)); if (r.managed) bad(`step ${n}: @${r.name} belongs to a bot`); if (o.to !== 'everyone') { if (!Array.isArray(o.to) || !o.to.length) bad(`step ${n}: to isn't right`); o.to.forEach(role); } const p = r.kind ? plan.ops.find(x => x.ref === o.role)?.permissions || [] : names(r.permissions); if (p.some(x => STRONG.includes(x) || x === 'Administrator')) bad(`step ${n}: @${r.name} is a staff role, a plan can't hand it out`); lines.push(`🙋 **@${r.name}** for ${o.to === 'everyone' ? 'everyone who is here now' : 'everyone with ' + o.to.map(x => '@' + role(x).name).join(' or ')}`); }
    else if (o.do === 'onboarding') { if (o.prompts !== undefined) { if (!Array.isArray(o.prompts) || o.prompts.length > 15) bad(`step ${n}: prompts`); for (const p of o.prompts) { str(p.title, 100, 'title'); if (!Array.isArray(p.options) || !p.options.length || p.options.length > 50) bad(`step ${n}: options`); for (const x of p.options) { str(x.title, 50, 'option'); for (const y of x.roles || []) { const r = mine(role(y)); if (!r.kind && names(r.permissions).some(q => STRONG.includes(q) || q === 'Administrator')) bad(`step ${n}: @${r.name} is a staff role`); } (x.channels || []).forEach(chan); } } } (o.channels || []).forEach(chan); lines.push(`🚪 Discord's own onboarding: ${o.enabled === undefined ? 'changed' : o.enabled ? 'on' : 'off'}${o.prompts ? ` · ${o.prompts.length} question${o.prompts.length === 1 ? '' : 's'}` : ''}`); }
    else if (o.do === 'levels-from-roles') lines.push('⭐ levels from the level roles people already have');
    else bad(`step ${n}: bear doesn't know "${cut(String(o.do), 30)}"`);
  }
  if (noise.length) lines.unshift(`🔊 ${noise.length} new sounds: ${noise.join(', ')}`); if (stick.length) lines.unshift(`🌟 ${stick.length} new stickers: ${stick.join(', ')}`);
  if (fresh.length) lines.unshift(`😀 ${fresh.length} new emojis: ${fresh.join(', ')}`); if (lost.length) lines.unshift(`🗑️ **${lost.length} emojis go:** ${lost.map(e => `<${e.animated ? 'a' : ''}:${e.name}:${e.id}>`).join(' ')}`); if (gone.length) lines.unshift(`🗑️ **${gone.length} roles go** (people who have them): ${gone.join(', ')}`);
  return { ops: plan.ops, lines, removes: gone.length + lost.length, warn: [...new Set(warn)] };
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
  const refs = {}, back = [], failed = [], id = v => refs[v] || v, why = 'server plan'; let done = 0;
  back.push({ do: 'settings', data: structuredClone(settings(guild)) });
  const all = [...db.kvGet('undo:' + guild.id, []), { at: Date.now(), by: actor.id, back }].slice(-8), keep = () => db.kvSet('undo:' + guild.id, all); keep(); // also there when bear stops halfway
  for (const [k, o] of ops.entries()) {
    try {
      if (o.do === 'rules') { const c = guild.channels.cache.get(id(o.channel)), was = rawOvers(c); await setRules(c, o.set.map(x => ({ ...x, id: id(x.id) }))); back.push({ do: 'rules', channel: c.id, set: was }); }
      else if (o.do === 'role') { const r = guild.roles.cache.get(id(o.id)), was = { do: 'role', id: r.id, name: r.name, colors: tint(r), hoist: !!r.hoist, permissions: String(r.permissions.bitfield) }, e = { reason: why }; if (o.name !== undefined && r.id !== guild.id) e.name = o.name; if (o.color !== undefined) e.colors = { primaryColor: o.color }; if (o.shown !== undefined) e.hoist = !!o.shown; if (o.permissions !== undefined) e.permissions = new PermissionsBitField(bits(o.permissions).bitfield | (r.permissions.bitfield & ~KNOWN)); await r.edit(e); back.push(was); }
      else if (o.do === 'channel') { const c = guild.channels.cache.get(id(o.id)), was = { do: 'channel', id: c.id, name: c.name, topic: c.topic ?? null, slowmode: c.rateLimitPerUser || 0, parent: c.parentId || null, keys: ['name', 'topic', 'slowmode', 'parent'].filter(x => o[x] !== undefined) }, e = { reason: why }; if (o.name !== undefined) e.name = o.name; if (o.topic !== undefined) e.topic = o.topic; if (o.slowmode !== undefined) e.rateLimitPerUser = o.slowmode; if (o.parent !== undefined) { e.parent = o.parent ? id(o.parent) : null; e.lockPermissions = false; } await c.edit(e); back.push(was); }
      else if (o.do === 'new-role') { const r = await guild.roles.create({ name: o.name, colors: { primaryColor: o.color || '#000000' }, hoist: !!o.shown, permissions: bits(o.permissions), reason: why }); refs[o.ref] = r.id; back.push({ do: 'made-role', id: r.id }); }
      else if (o.do === 'new-channel') { const c = await guild.channels.create({ name: o.name, type: MAKE[o.type], parent: o.parent ? id(o.parent) : undefined, topic: o.topic, reason: why, permissionOverwrites: [{ id: guild.id, deny: [P.ViewChannel] }, { id: guild.members.me.id, allow: [P.ViewChannel, P.SendMessages, P.Connect] }] }); refs[o.ref] = c.id; back.push({ do: 'made-channel', id: c.id }); }
      else if (o.do === 'role-order') { const list = o.ids.map(x => guild.roles.cache.get(id(x))), was = list.map(r => ({ role: r.id, position: r.position })), slots = was.map(x => x.position).sort((a, b) => b - a); await guild.roles.setPositions(list.map((r, n) => ({ role: r.id, position: slots[n] }))); back.push({ do: 'role-order', was }); } // first = highest
      else if (o.do === 'channel-order') { const list = o.ids.map(x => guild.channels.cache.get(id(x))), was = list.map(c => ({ channel: c.id, position: c.rawPosition })); await guild.channels.setPositions(list.map((c, n) => ({ channel: c.id, position: n }))); back.push({ do: 'channel-order', was }); }
      else if (o.do === 'setting') { const s = structuredClone(settings(guild)); setSafe(guild, actor, s, o.path, deep(o.value, refs)); saveSettings(guild, s); }
      else if (o.do === 'delete-role') { const r = guild.roles.cache.get(o.id), was = { do: 'gone-role', id: r.id, name: r.name, colors: tint(r), hoist: !!r.hoist, mentionable: !!r.mentionable, position: r.position, permissions: String(r.permissions.bitfield), members: [...r.members.keys()], channels: [...guild.channels.cache.values()].map(c => [c.id, rawOvers(c).find(x => x.id === r.id)]).filter(x => x[1]) }; await r.delete(why); back.push(was); }
      else if (o.do === 'delete-emoji') { const e = guild.emojis.cache.get(o.id), q = await fetch(`https://cdn.discordapp.com/emojis/${e.id}.${e.animated ? 'gif' : 'png'}`, { signal: AbortSignal.timeout(15e3) }); if (!q.ok) bad('couldn\'t save the picture first, so it stays'); const was = { do: 'gone-emoji', name: e.name, data: Buffer.from(await q.arrayBuffer()).toString('base64') }; await e.delete(why); back.push(was); }
      else if (o.do === 'new-emoji') { const e = await guild.emojis.create({ attachment: picture(o.data), name: o.name, reason: why }); back.push({ do: 'made-emoji', id: e.id }); const m = db.kvGet('emotes:' + guild.id, {}); m[e.id] = mark(o.data); db.kvSet('emotes:' + guild.id, m); }
      else if (o.do === 'new-sticker') { const x = await guild.stickers.create({ file: kitFile(`stickers/${o.name}.png`), name: 'bear ' + o.name, tags: KIT.stickers[o.name], description: 'made by bear', reason: why }); back.push({ do: 'made-sticker', id: x.id }); }
      else if (o.do === 'new-sound') { const x = await guild.soundboardSounds.create({ file: kitFile(`sounds/${o.name}.mp3`), contentType: 'audio/mpeg', name: o.name.replace(/-/g, ' '), emojiName: KIT.sounds[o.name], volume: 1, reason: why }); back.push({ do: 'made-sound', id: x.soundId }); }
      else if (o.do === 'role-icon') { const r = guild.roles.cache.get(id(o.id)), was = { do: 'had-icon', id: r.id, data: await kept(r.iconURL?.({ extension: 'png', size: 128 })), emoji: r.unicodeEmoji || null }; await r.edit({ icon: fs.readFileSync(kitFile(`roles/${o.icon}.png`)), unicodeEmoji: null, reason: why }); back.push(was); }
      else if (o.do === 'server-picture') { const was = { do: 'had-picture', what: o.what, data: await kept(o.what === 'banner' ? guild.bannerURL?.({ size: 1024 }) : guild.splashURL?.({ size: 1024 })) }; await guild.edit({ [o.what]: fs.readFileSync(kitFile(PICS[o.what].file)), reason: why }); back.push(was); }
      else if (o.do === 'give-role') { const r = id(o.role), from = o.to === 'everyone' ? null : o.to.map(id), who = [...guild.members.cache.values()].filter(m => !m.user.bot && !m.roles.cache.has(r) && (!from || from.some(x => m.roles.cache.has(x)))), got = []; back.push({ do: 'gave-role', role: r, got }); for (const m of who) { await m.roles.add(r, why); got.push(m.id); if (got.length % 20 === 0) await tell(k + 1).catch(() => { }); } }
      else if (o.do === 'onboarding') { const b = await guild.fetchOnboarding(), was = { do: 'onboarding', enabled: b.enabled, channels: [...b.defaultChannels.keys()], prompts: [...b.prompts.values()].map(p => ({ title: p.title, single: p.singleSelect, required: p.required, options: [...p.options.values()].map(x => ({ title: x.title, description: x.description, emoji: x.emoji?.id || x.emoji?.name || null, roles: [...x.roles.keys()], channels: [...x.channels.keys()] })) })) }; await onboard(guild, o, id); back.push(was); }
      else if (o.do === 'levels-from-roles') { const l = await liftLevels(guild); back.push({ do: 'levels', was: l.was }); }
      done++;
    } catch (e) { failed.push(`step ${k + 1} (${o.do}): ${e.message}`); log.warn(`[server] step ${k + 1}:`, e.message); }
    if (k % 4 === 3) { keep(); await tell(k + 1).catch(() => { }); }
  }
  keep(); return { done, failed };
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
    else if (o.do === 'made-sticker') await guild.stickers.cache.get(o.id)?.delete('undo'); else if (o.do === 'made-sound') await guild.soundboardSounds.delete(o.id, 'undo');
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
const PICS = { banner: { name: 'the server banner', needs: 'BANNER', file: 'banner.gif', text: 'bear\'s café in the snow' }, splash: { name: 'the invite background', needs: 'INVITE_SPLASH', file: 'splash.png', text: 'bear\'s café, big' } };
async function kept(url) { if (!url) return null; const q = await fetch(url, { signal: AbortSignal.timeout(20e3) }); if (!q.ok) bad('couldn\'t save the old picture first, so it stays'); const b = Buffer.from(await q.arrayBuffer()); if (b.length > 8e6) bad('the old picture is too big to keep for undo, so it stays'); return b.toString('base64'); }
/** the steps for one part of the kit: only what isn't here yet, only what there is room for */
export function kitOps(guild, what) {
  const tier = guild.premiumTier || 0, ops = []; let full = 0;
  if (what === 'stickers') { const have = [...guild.stickers.cache.values()], names = new Set(have.map(x => x.name)); let room = [5, 15, 30, 60][tier] - have.length; for (const name of Object.keys(KIT.stickers)) { if (names.has('bear ' + name)) continue; if (room-- <= 0) { full++; continue; } ops.push({ do: 'new-sticker', name }); } }
  if (what === 'sounds') { const have = [...(guild.soundboardSounds?.cache?.values() || [])], names = new Set(have.map(x => x.name)); let room = [8, 24, 36, 48][tier] - have.length; for (const name of Object.keys(KIT.sounds)) { if (names.has(name.replace(/-/g, ' '))) continue; if (room-- <= 0) { full++; continue; } ops.push({ do: 'new-sound', name }); } }
  if (what === 'icons') { if (!has(guild, 'ROLE_ICONS')) bad('Role icons need boost level 2.'); const top = guild.members.me.roles.highest.position; for (const r of [...guild.roles.cache.values()].sort((a, b) => b.position - a.position)) { if (r.icon || r.unicodeEmoji || r.position >= top || /ping/i.test(r.name) || r.id === guild.id || (r.managed && !r.tags?.premiumSubscriberRole)) continue; const k = KIT.roles.find(x => x[1].test(r.name.normalize('NFKC'))); if (k) ops.push({ do: 'role-icon', id: r.id, icon: k[0] }); } }
  if (what === 'banner' || what === 'splash') ops.push({ do: 'server-picture', what });
  return { ops, full };
}
const waiting = new Map(), running = new Set();
const end = (r, t) => embed(`${r.failed.length ? '⚠️' : '✅'} ${t}${r.failed.length ? `\n\n**didn't work (${r.failed.length}):**\n${cut(r.failed.join('\n'), 1500)}` : ''}`, { color: r.failed.length ? COLOR.pink : COLOR.ok });
export function register() {
  B.slash(new S().setName('server').setDescription('Tidy up the whole server with a plan (owner only)').setDefaultMemberPermissions(P.Administrator)
    .addSubcommand(s => s.setName('check').setDescription('Look at all roles, channels and permissions, and make a file of it'))
    .addSubcommand(s => s.setName('apply').setDescription('Show what a plan would change, then do it').addAttachmentOption(o => o.setName('file').setDescription('The plan (.json)').setRequired(true)))
    .addSubcommand(s => s.setName('emotes').setDescription('Add bear\'s own 100 emotes to this server').addBooleanOption(o => o.setName('remove_old').setDescription('Remove all the emotes that are here now first')))
    .addSubcommand(s => s.setName('extras').setDescription('Add bear\'s stickers, soundboard sounds, role icons or a banner').addStringOption(o => o.setName('what').setDescription('What to add').setRequired(true).addChoices({ name: '16 moving stickers', value: 'stickers' }, { name: '14 soundboard sounds', value: 'sounds' }, { name: 'icons for the roles', value: 'icons' }, { name: 'server banner (moving)', value: 'banner' }, { name: 'invite background', value: 'splash' })))
    .addSubcommand(s => s.setName('undo').setDescription('Put everything back the way it was before the last plan')), async i => {
    if (!boss(i)) return fail(i, 'Only the owner of the server can do that.'); const sub = i.options.getSubcommand(); await i.deferReply({ flags: 64 });
    if (sub === 'check') {
      const { found, map } = await check(i.guild); const file = new AttachmentBuilder(Buffer.from(JSON.stringify(map, null, 1)), { name: 'server-map.json' });
      return say(i, { embeds: [embed(`**${map.roles.length}** roles · **${map.channels.length}** channels\n\n${found.length ? `**worth a look (${found.length})**\n${cut(found.map(x => '• ' + x).join('\n'), 2600)}` : 'Nothing odd found.'}\n\n-# The file has roles, channels, permissions and bear's settings. No messages.`, { title: 'server check' })], files: [file] });
    }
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
