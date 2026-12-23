# 🧸 setting up bear

About 10 minutes, once. After that you just open `start-bear.bat`.

## 1. Install Node.js

Get the **LTS** version from [nodejs.org](https://nodejs.org) and install it with all the default options.

## 2. Make the bot in Discord

1. Open the [Discord Developer Portal](https://discord.com/developers/applications) and click **New Application**. Name it `bear`.
2. Go to **Bot**:
   - Set the username to `bear`. You don't need to upload the avatar: bear sets it from `assets/avatar.png` the first time it starts.
   - Press **Reset Token** and copy the token. It's the bot's password, so don't paste it anywhere except the `.env` file.
   - Further down, under **Privileged Gateway Intents**, switch on **Presence Intent**, **Server Members Intent** and **Message Content Intent**, then save.
3. Go to **OAuth2 → URL Generator**: tick `bot` and `applications.commands`, then under Bot Permissions tick `Administrator`. Open the link at the bottom and add bear to your servers (discord.gg/cukees, SPDR…).
   - Or use this link, with your Application ID from **General Information**:
     `https://discord.com/oauth2/authorize?client_id=YOUR_APP_ID&scope=bot+applications.commands&permissions=8`

## 3. Start bear

1. Unzip the `bear` folder somewhere it can stay, e.g. `C:\bear`.
2. Open `bot\start-bear.bat`. The first time, it installs what it needs and opens a settings file in Notepad:
   - paste the token after `DISCORD_TOKEN=`
   - `OWNER_IDS` already has your Discord ID (501069608099250187)
   - put your music folders after `BREW_MUSIC_DIRS=` (e.g. `D:\Music`) so `/play song:` can play your Brew library
   - save and close Notepad
3. Open `start-bear.bat` again. You'll see `bear is online`.

## 4. Connect the dashboard (once)

The console shows a box with a code like `ABCD-1234`. Open **[bear.cukees.com/pair](https://bear.cukees.com/pair)**, type the code and press **pair**.
After that, type **`/dashboard`** in Discord: bear gives you a private login link that works once.

In the dashboard you get:
- **terminal**: live logs plus commands (`help` lists them all, e.g. `status`, `guilds`, `say`, `music`, `brew`, `reports`, `restart`)
- **each server**: numbers and charts, members (warn, time out, ban, roles, notes), cases, levels, messages with a live preview, planned messages, feeds, giveaways, applications, every setting, and a backup file
- **music**: what plays where, with pause, skip and volume

Server admins (people with Manage Server) can log in with `/dashboard` too. They only see their own servers and can only do what their Discord role allows, with no terminal and no logs.

## 5. Set up a server

- `/config quicksetup` makes a private `#bear-logs` channel and turns on protection (automod, anti-raid) and levels.
- `/brew setup` (in discord.gg/cukees): the channel for **new Brew builds** (posted automatically when a new Windows build is on cukees.com), plus the channels for **/report** bug reports and **/request** feature requests. Reports from any server land there, and your team answers with buttons. The person gets a DM when the status changes.
- `/brew connect` (owner, once): links bear with Brew. Press **open Brew**, sign in as yourself, press **Connect bear**. From then on every `/report` and `/request` also lands in Brew → **Members → Support**; ticking one there marks it done in Discord and DMs the person, and your team's buttons in Discord tick it in Brew. Messages from cukees.com/support stay private and never go to Discord. (`brew-connect` in the dashboard terminal does the same.)
- **Verification:** `/verify setup` with the role people get. They press the button and type five letters from a picture only they see. Three wrong tries mean a five-minute wait. `/verify captcha` turns the picture off or sets a minimum account age. For it to matter, @everyone must not see your channels and the role must.
- **Levels:** on from the start, for messages and voice (voice counts with two or more people in the channel).
- **`/protect on`** (server owner): if someone from the staff, or a hacked account, deletes, kicks or bans 5 or more times in a minute, bear takes their staff roles. Put bear's role above the staff roles.
- Then whatever you like: `/welcome set`, `/rolepanel create`, `/ticket panel`, `/starboard`, `/suggestions channel`, `/tempvoice setup`, `/counting`, `/birthday setup`, `/levels reward`…
- `/help` shows everything.

## 6. Music

- `/play file:` upload an mp3, m4a, wav, flac or ogg (up to 5 at once). bear plays it in your voice channel.
- `/play song:` start typing and pick from your Brew library, including whole albums and artists.
- Right-click a message with audio files → **Apps → Play in voice**.
- Buttons on the now-playing card: back, pause, skip, stop, loop, ±10 s, shuffle, volume.
- **Quality:** bear sends Opus at the voice channel's bitrate. Set your channel's bitrate to the maximum (Edit Channel → Bitrate: 96 kbps normally, up to 384 kbps with boosts). Volume 100% means the file goes through untouched.
- YouTube and Spotify links don't work, on purpose: they break all the time and go against YouTube's rules. Upload the file or add it to your Brew folder.

## 7. Name, picture, banner and bio

All of these live on bear's app in the [Discord Developer Portal](https://discord.com/developers/applications) → **bear**:
- **General Information → Description**: the bio ("About Me" on bear's profile), up to 400 characters.
- **Bot → Username, Icon, Banner**: the name, avatar and banner.

Or let bear do it on its next start:
- **banner:** put a picture called `banner.png` (or `.jpg`/`.gif`, at least 680×240) in `bot\assets`.
- **bio:** write it after `BIO=` in `bot\.env` (`\n` starts a new line).
- **avatar:** replace `bot\assets\avatar.png`.

Then close and reopen `start-bear.bat`. bear only changes them when they're different from last time.

## 8. Keep it running

- `autostart-on.bat`: bear starts (minimised) every time you log in to Windows. `autostart-off.bat` undoes it.
- If bear crashes, `start-bear.bat` restarts it after 5 seconds by itself.
- `update.bat` gets the newest version.
- Close the window to stop bear.

## 9. Moving to 24/7 hosting later

bear runs anywhere Node runs. When you want it online while your PC is off:

| option | about | cost |
|---|---|---|
| **Railway** (recommended) | Always on. Connect the GitHub repo and it redeploys by itself on every update | ~$5/month (Hobby) |
| Bot-host panel (Sparked Host, ZAP-Hosting, PebbleHost…) | Cheapest: upload the folder and press start | ~€1–3.50/month |
| VPS (e.g. Hetzner) | A full Linux server: most control, but you maintain it | ~€5.50+/month |

To move: copy the `bot` folder **including `.env` and the `data` folder** (that keeps all settings, levels, cases and the dashboard pairing), then start it there with `npm install` and `npm start`.
Your Brew library folders only exist on your PC, so on a server `/play song:` needs the music copied there too. Uploads and links work anywhere.

On a panel host like PebbleHost: upload the files, choose Node.js 22 or newer and `index.js` as the start file. To update later, stop bear, upload the new files over the old ones, **keep `.env`, `data` and your pictures in `assets`**, and start it again.
