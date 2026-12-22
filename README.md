# 🧸 bear

An all-in-one Discord bot by [cukees](https://cukees.com): moderation, automod, logs, welcome, self roles, tickets, levels, economy, giveaways, music and Brew ☕. Server settings live on the web dashboard at **[bear.cukees.com](https://bear.cukees.com)**.

**97 slash commands · 227 with subcommands · 4 right-click actions · 29 dashboard terminal commands**

| | |
|---|---|
| 🛡️ **moderation** | ban (incl. timed), unban, softban, massban, kick, timeout, warn with automatic punishments, cases, staff notes, purge with filters, slowmode, lock/unlock, server lockdown, nicknames, roles (incl. give-to-everyone) |
| 🤖 **automod** | invites, links (allow list), blocked words with wildcards, caps, mass mentions, @everyone attempts, emoji spam, message spam, repeats, zalgo, line limits, raid detection → lockdown, join gate (new accounts, no avatar); ignore channels/roles |
| 📜 **logs** | deleted/edited/purged messages, joins with invite tracking, leaves, kicks, bans, timeouts, roles, nicknames, profiles, voice, channels, roles, server, emojis, threads, invites |
| 👋 **welcome** | welcome/goodbye cards, welcome DMs, auto roles (people/bots), give roles back on rejoin, verify button |
| 🎭 **roles** | self-role panels with buttons, dropdowns or reactions; one-click color roles |
| 🎫 **tickets** | panel → private channel, claim, add/remove people, close with a transcript (log + DM) |
| 🍪 **levels & economy** | XP for chat and voice, role rewards, rank, leaderboards (levels, cookies, messages, invites); daily streaks, work, beg, pay, bank, rob, coinflip/slots/dice, shop with roles |
| 🎉 **community** | giveaways, Discord polls, suggestions with votes and staff answers, starboard, reminders (repeating), scheduled messages, birthdays (with role), AFK |
| 🧰 **channels** | tags, auto-responders, sticky messages, join-to-create voice rooms, counting, auto-threads, auto-publish, media-only, auto-reactions |
| 🎵 **music** | **upload an mp3/m4a/wav/flac and it plays in VC** at the channel's full bitrate (ffmpeg → Opus, no extra re-encoding steps); Brew library search incl. whole albums/artists; direct links; queue, loop, shuffle, seek, volume, buttons, 24/7 mode, DJ role |
| ☕ **Brew** | **`/np` shows what you're playing in any server, DM or group chat** (add bear to your own Discord account, link Brew once), `/brew nowplaying` (Discord status or a linked Brew account), who's listening, new Brew for Windows builds announced automatically, `/report` + `/request` with a status workflow that lands in Brew's support inbox (`/brew connect`), library search, download links |
| 🧰 **tools** | help, ping, about, info cards (user, server, role, channel, members, avatar, banner, first message), emoji steal/big, snipe, embed builder, say, calculator, timestamps, colors, weather, bookmarks, report-to-mods |
| 🎲 **fun** | `/fun` 8ball, dice, rps, choose, rate, ship, jokes, would-you-rather, truth/dare, trivia, tic-tac-toe, mock, clap, emojify… plus `/hug`, `/pat`, `/cookie` |

## Layout

```
bot/         the bot (Node 22.13+, discord.js 14, @discordjs/voice with DAVE, SQLite built into Node)
  src/index.js           start
  src/bear.js            command/button/event registry
  src/modules/*.js       one file per feature area
  src/dashboard-link.js  talks to bear.cukees.com (outgoing only, nothing opened on your PC)
  start-bear.bat         Windows: install + run + restart on crash
dashboard/   the Cloudflare Worker + D1 behind bear.cukees.com
```

Setup: **[SETUP.md](SETUP.md)**. `npm run check` (in `bot/`) loads every module and checks all commands against Discord's limits.

## Dashboard security

- Pairing: the bot shows a one-time code in its own console; that code is entered once at `/pair`. The bot's key is stored only as a hash.
- Login: `/dashboard` in Discord gives a one-time link (10 minutes). Sessions are HttpOnly cookies; every change needs a same-site header.
- Server admins only see and change their own servers (checked by the Worker and again by the bot). Logs and the terminal are owner-only.

MIT license.
