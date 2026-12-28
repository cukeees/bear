// 🧸 bear — start here.
import { Client, GatewayIntentBits as I, Partials, ActivityType, Events } from 'discord.js';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { config } from './config.js';
import { log } from './log.js';
import { db } from './db.js';
import { B } from './bear.js';
import * as dash from './dashboard-link.js';
import { loadIcons, allColours } from './icons.js';

if (!config.token) {
  log.error('No bot token. Open the .env file next to package.json and paste your token after DISCORD_TOKEN= (see SETUP.md).');
  process.exit(1);
}

const client = new Client({
  intents: [I.Guilds, I.GuildMembers, I.GuildModeration, I.GuildExpressions, I.GuildInvites, I.GuildVoiceStates, I.GuildPresences, I.GuildMessages, I.GuildMessageReactions, I.MessageContent, I.DirectMessages],
  partials: [Partials.Message, Partials.Channel, Partials.Reaction, Partials.GuildMember, Partials.User],
  allowedMentions: { parse: ['users'], repliedUser: true },
});
B.client = client;

const MODULES = ['logging', 'moderation', 'automod', 'welcome', 'roles', 'tickets', 'levels', 'economy', 'utility', 'fun', 'community', 'channels', 'music', 'clips', 'brew', 'reports', 'extras', 'games', 'protect', 'server', 'regulars', 'guess', 'config'];
for (const m of MODULES) {
  const mod = await import(`./modules/${m}.js`);
  mod.register();
  if (mod.musicStatus) B.musicStatus = mod.musicStatus;
}
dash.registerTerminal();

// send the slash commands to Discord only when they changed (so restarts are instant)
B.syncCommands = async (force = false) => {
  const body = B.commandJSON(), hash = crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex');
  if (!force && db.kvGet('commands:hash') === hash) return 0;
  if (config.devGuild) await client.application.commands.set(body, config.devGuild).catch(e => log.warn('dev server commands:', e.message));
  await client.application.commands.set(body);
  db.kvSet('commands:hash', hash);
  log.ok(`sent ${body.length} commands to Discord`);
  return body.length;
};

client.once(Events.ClientReady, async c => {
  log.ok(`🧸 ${c.user.tag} is online in ${c.guilds.cache.size} server${c.guilds.cache.size === 1 ? '' : 's'}`);
  if (!config.owners.length) log.warn('OWNER_IDS is empty in .env: nobody can use owner commands or the full dashboard.');
  // /np follows you into any server: that needs bear's application to allow being added to a person's account ("user
  // install"). bear switches it on by itself, once; the switch is also in the Developer Portal → Installation.
  try {
    const app = await c.rest.get('/applications/@me'), types = app.integration_types_config || {};
    if (!types['1']) { await c.rest.patch('/applications/@me', { body: { integration_types_config: { 0: types['0'] || {}, 1: { oauth2_install_params: { scopes: ['applications.commands'], permissions: '0' } } } } }); log.ok('bear can now be added to your own Discord account'); }
    log.info(`use /np in any server: https://discord.com/oauth2/authorize?client_id=${app.id}&integration_type=1&scope=applications.commands`);
  } catch (e) { B.userInstall = false; log.warn('/np only works where bear is a member: turn on "User Install" in the Developer Portal → Installation, then restart bear.', e.message); }
  await loadIcons(c); allColours().catch(() => { });
  await B.syncCommands().catch(e => log.error('could not send the commands to Discord:', e.message));
  // the avatar from assets/avatar.png, once (Discord limits how often it can change)
  try {
    if (fs.existsSync(config.avatarFile)) {
      const buf = fs.readFileSync(config.avatarFile), h = crypto.createHash('sha1').update(buf).digest('hex');
      if (db.kvGet('avatar:hash') !== h) { await c.user.setAvatar(buf); db.kvSet('avatar:hash', h); log.ok('avatar updated'); }
    }
  } catch (e) { log.warn('could not set the avatar (Discord allows only a few changes per hour):', e.message); }
  // the banner from assets/banner.png (or .jpg/.gif), once per new picture
  try {
    const f = ['png', 'jpg', 'jpeg', 'gif', 'webp'].map(x => config.bannerFile.replace(/\.\w+$/, '.' + x)).find(x => fs.existsSync(x));
    if (f) {
      const buf = fs.readFileSync(f), h = crypto.createHash('sha1').update(buf).digest('hex');
      if (db.kvGet('banner:hash') !== h) { await c.user.setBanner(buf); db.kvSet('banner:hash', h); log.ok('banner updated'); }
    }
  } catch (e) { log.warn('could not set the banner:', e.message); }
  // the bio ("About Me" on bear's profile) from BIO= in .env; \n is a new line
  try {
    if (config.bio) {
      const bio = config.bio.replace(/\\n/g, '\n').slice(0, 400);
      if (db.kvGet('bio') !== bio) { await c.application.edit({ description: bio }); db.kvSet('bio', bio); log.ok('bio updated'); }
    }
  } catch (e) { log.warn('could not set the bio:', e.message); }
  c.user.setActivity({ name: 'cookies 🍪 · /help', type: ActivityType.Custom, state: '🧸 /help · cukees.com' });
  dash.start();
});
client.on(Events.InteractionCreate, i => B.dispatch(i));
client.on(Events.GuildCreate, g => log.ok(`joined a server: ${g.name} (${g.memberCount} members)`));
client.on(Events.GuildDelete, g => log.warn(`left a server: ${g.name}`));
client.on(Events.Warn, w => log.warn('[discord]', w));
client.on(Events.Error, e => log.error('[discord]', e));
process.on('unhandledRejection', e => log.error('[unhandled]', e));
process.on('uncaughtException', e => log.error('[crash avoided]', e));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { log.info('bye 🧸'); client.destroy().finally(() => process.exit(0)); });

log.info(`starting bear · ${B.commands.size} commands, ${B.menus.size} right-click actions, ${B.terminal.size} terminal commands`);
try { await client.login(config.token); } catch (e) {
  const m = String(e?.message || e);
  if (e?.code === 'TokenInvalid' || /invalid token/i.test(m)) log.error('Discord doesn\'t accept the bot token. Developer Portal → your app → Bot → Reset Token, paste the new one after DISCORD_TOKEN= in .env (no spaces, no quotes), save, start again.');
  else if (/disallowed intents/i.test(m)) log.error('Three switches are still off. Developer Portal → your app → Bot → Privileged Gateway Intents: turn on Presence, Server Members and Message Content, save, start again.');
  else log.error('Could not log in to Discord:', m);
  process.exit(1);
}
