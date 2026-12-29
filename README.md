# 🧸 bear

An all-in-one Discord bot by [cukees](https://cukees.com): moderation, automod, logs, welcome, self roles, tickets, levels, economy, giveaways, music and Brew ☕. Server settings live on the web dashboard at **[bear.cukees.com](https://bear.cukees.com)**.

**94 slash commands · 248 with subcommands · 4 right-click actions · 30 dashboard terminal commands**

| | |
|---|---|
| 🛡️ **moderation** | ban (incl. timed), unban, massban, kick (with message wipe), timeout, warn with automatic punishments, cases, staff notes, purge with filters, slowmode, lock/unlock, server lockdown, nicknames, roles (incl. give-to-everyone), **`/protect`** against staff or bots that suddenly delete channels or ban everyone |
| 🤖 **automod** | invites, links (allow list), blocked words with wildcards, caps, mass mentions, @everyone attempts, emoji spam, message spam, repeats, zalgo, line limits, raid detection → lockdown, join gate (new accounts, no avatar); ignore channels/roles |
| 📜 **logs** | deleted/edited/purged messages, joins with invite tracking, leaves, kicks, bans, timeouts, roles, nicknames, profiles, voice, channels, roles, server, emojis, threads, invites |
| 👋 **welcome** | **moving pixel cards with the person's own picture** for welcome, goodbye, level-ups, boosts and birthdays, buttons to say hi, welcome DMs, auto roles (people/bots), give roles back on rejoin, **verify button with a picture captcha** and a minimum account age |
| 🎭 **roles** | self-role panels with buttons, dropdowns or reactions; one-click color roles |
| 🎫 **tickets** | panel → private channel, claim, add/remove people, close with a transcript (log + DM) |
| 🍪 **levels & economy** | XP for chat and voice (adjustable, weekend bonus, bonus roles), role rewards, rank, leaderboards (levels, this week, voice, cookies, messages, invites), `/profile`; daily streaks, work, **`/bake`** (collect 20 cookies), pay, bank, rob, blackjack/coinflip/slots/dice, shop with roles |
| 🎉 **community** | giveaways (for a role or from a level up), Discord polls, suggestions with votes and staff answers, starboard, reminders (repeating), scheduled messages, birthdays (with role), AFK, staff applications, anonymous confessions, `/recap` of the week or month |
| ⏰ **by itself** | with `/auto`: a question of the day when the chat is quiet, the song of the week, a list of who is listening on Brew right now, a weekly summary and a nudge about unanswered tickets for the owner |
| 🎧 **guess the song** | `/guess play`: bear plays 20 seconds in voice, the first right answer in the chat wins cookies. `/guess add` puts your own songs in |
| 🧰 **channels** | tags, auto-responders, sticky messages, join-to-create voice rooms with buttons, counter channels, YouTube/Reddit/RSS posts, counting, auto-threads, auto-publish, media-only, auto-reactions |
| 🎵 **music** | **upload an mp3/m4a/wav/flac and it plays in VC** at the channel's full bitrate (ffmpeg → Opus, no extra re-encoding steps); Brew library search incl. whole albums/artists; direct links; queue, loop, shuffle, seek, volume, buttons, 24/7 mode, DJ role |
| ☕ **Brew** | **`/np` shows what you're playing in any server, DM or group chat** (add bear to your own Discord account, link Brew once) with how often you played it, `/charts` for the songs this server likes, `/brew nowplaying` (Discord status or a linked Brew account), who's listening, new Brew for Windows and iPhone versions announced automatically, `/report` + `/request` with a status workflow that lands in Brew's support inbox (`/brew connect`), library search, download links |
| 🧰 **tools** | help, about, info cards (user, server, role, channel, members, avatar, banner, first message), emoji steal/big, snipe, embed builder, say, calculator, timestamps, weather, bookmarks, report-to-mods |
| 🎲 **fun** | `/fun` 8ball, dice, rps, choose, rate, ship, jokes, would-you-rather, truth/dare, trivia, tic-tac-toe, connect four, hug, pat, mock, clap, emojify… plus `/cookie` and **`/word`**, one word a day for everyone |

## Layout

```
bot/         the bot (Node 22.13+, discord.js 14, @discordjs/voice with DAVE, SQLite built into Node)
  index.js               start file for hosts (starts src/index.js)
  src/index.js           start
  src/bear.js            command/button/event registry
  src/modules/*.js       one file per feature area
  src/web.js             what the dashboard may see and do (checks the person's Discord rights every time)
  src/dashboard-link.js  talks to bear.cukees.com (outgoing only, nothing opened on your PC)
  start-bear.bat         Windows: install + run + restart on crash
dashboard/   the Cloudflare Worker + D1 behind bear.cukees.com
  src/                   server, page, look; `node build.mjs` turns them into worker.js
tests/       bot.mjs and dashboard.mjs: a pretend Discord server, nothing is sent anywhere
```

Setup: **[SETUP.md](SETUP.md)**. `npm run check` (in `bot/`) loads every module and checks all commands against Discord's limits.

## Dashboard security

- Pairing: the bot shows a one-time code in its own console; that code is entered once at `/pair`. The bot's key is stored only as a hash.
- Login: `/dashboard` in Discord gives a one-time link (10 minutes). Sessions are HttpOnly cookies; every change needs a same-site header.
- On the dashboard people can only do what their own Discord role allows: no roles above theirs, no bans without Ban Members.
- Server admins only see and change their own servers (checked by the Worker and again by the bot). Logs and the terminal are owner-only.

MIT license.
