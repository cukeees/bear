// 🧸 bear — start here.
import { Client, GatewayIntentBits as I, Partials, ActivityType, Events } from 'discord.js';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { config } from './config.js';
import { log } from './log.js';
import { db } from './db.js';
import { B } from './bear.js';
import * as dash from './dashboard-link.js';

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

const MODULES = ['logging', 'moderation', 'automod', 'welcome', 'roles', 'tickets', 'levels', 'economy', 'utility', 'fun', 'community', 'channels', 'music', 'brew', 'reports', 'config'];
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
  await B.syncCommands().catch(e => log.error('could not send the commands to Discord:', e.message));
  // the avatar from assets/avatar.png, once (Discord limits how often it can change)
  try {
    if (fs.existsSync(config.avatarFile)) {
      const buf = fs.readFileSync(config.avatarFile), h = crypto.createHash('sha1').update(buf).digest('hex');
      if (db.kvGet('avatar:hash') !== h) { await c.user.setAvatar(buf); db.kvSet('avatar:hash', h); log.ok('avatar updated'); }
    }
  } catch (e) { log.warn('could not set the avatar (Discord allows only a few changes per hour):', e.message); }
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
await client.login(config.token);
