// bear — settings from the .env file next to package.json
import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const list = v => String(v || '').split(/[,;\s]+/).map(s => s.trim()).filter(Boolean);
const dirs = v => String(v || '').split(';').map(s => s.trim()).filter(Boolean); // Windows paths can have spaces: split on ; only

export const config = {
  token: process.env.DISCORD_TOKEN || '',
  owners: list(process.env.OWNER_IDS),
  devGuild: process.env.DEV_GUILD_ID || '',
  dashboardUrl: (process.env.DASHBOARD_URL || 'https://bear.cukees.com').replace(/\/+$/, ''),
  dashboard: process.env.DASHBOARD !== 'off',
  brewUrl: (process.env.BREW_URL || 'https://cukees.com').replace(/\/+$/, ''),
  brewDirs: dirs(process.env.BREW_MUSIC_DIRS),
  supportInvite: process.env.SUPPORT_INVITE || 'https://discord.gg/cukees',
  dataDir: path.resolve(ROOT, process.env.DATA_DIR || 'data'),
  avatarFile: path.resolve(ROOT, process.env.AVATAR_FILE || 'assets/avatar.png'),
  bannerFile: path.resolve(ROOT, process.env.BANNER_FILE || 'assets/banner.png'),
  bio: (process.env.BIO || '').trim(),
  maxUploadMB: Number(process.env.MAX_UPLOAD_MB || 200),
};

export const isOwner = id => config.owners.includes(String(id));
