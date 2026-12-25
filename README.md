<p align="center">
  <img src="https://github.com/Kazuto/Hanabi/assets/25435034/46aff019-0264-4628-9dd5-6f60f7000bd6" width="600" alt="Hanabi">
</p>

Greetings, dear user! I am Hanabi (花火, _fireworks_), your server's little helper. I welcome newcomers, keep an eye on things, remind you of what you'd otherwise forget, and bring a spark of fun when the chat gets quiet. 🌸

## What I can do

### Moderation

| Command                                 | Who can use it  | What it does                                                                        |
| --------------------------------------- | --------------- | ----------------------------------------------------------------------------------- |
| `/kick member [reason]`                 | Kick Members    | Kicks a member and DMs them the reason                                              |
| `/ban user [reason] [delete_messages]`  | Ban Members     | Bans anyone, even people who already left; optionally deletes their recent messages |
| `/unban user [reason]`                  | Ban Members     | Lifts a ban (paste the user ID)                                                     |
| `/timeout set member duration [reason]` | Timeout Members | Mutes a member for e.g. `10m`, `2h` or `3d` (max 28 days)                           |
| `/timeout clear member [reason]`        | Timeout Members | Lifts a timeout early                                                               |
| `/purge amount [user]`                  | Manage Messages | Bulk-deletes up to 100 recent messages, optionally from one user                    |
| `/warn add member reason`               | Timeout Members | Warns a member, DMs them and counts their warnings                                  |
| `/warn list user` · `/warn remove`      | Timeout Members | Shows someone's warnings, or removes one                                            |

I refuse to act on yourself, on me, on the server owner, or on anyone whose highest role is equal to or above yours. Every action is written to the **mod log** channel, together with member joins (including account age) and leaves. From the third warning on, I suggest a timeout. Warnings are saved to `storage/warnings.json`.

To change who can use a command, go to _Server Settings → Integrations → Hanabi_.

### Utility

| Command                                     | What it does                                            |
| ------------------------------------------- | ------------------------------------------------------- |
| `/poll question answers [hours] [multiple]` | Starts a native Discord poll. Separate answers with `;` |
| `/remind set in message`                    | Reminds you later, e.g. `in: 2h30m`, `in: 3 days`       |
| `/remind list` · `/remind cancel reminder`  | Shows or cancels your pending reminders                 |
| `/serverinfo`                               | Shows information about the server                      |
| `/userinfo [user]`                          | Shows information about you or someone else             |

Reminders are saved to `storage/reminders.json`, so they survive restarts.

### Community

| Command                                             | What it does                                                |
| --------------------------------------------------- | ----------------------------------------------------------- |
| `/birthday set day month`                           | Saves your birthday (no year)                               |
| `/birthday remove` · `/birthday list`               | Forgets your birthday, or shows upcoming ones               |
| `/gamenight plan game day time [channel] [details]` | Creates a Discord event, e.g. `day: friday`, `time: 20:00`  |
| `/gamenight cancel event`                           | Cancels a game night (whoever planned it, or Manage Events) |

- **Birthdays** are celebrated at 9:00 in the birthday channel, and the birthday role is given for the day. February 29th birthdays are celebrated on the 28th in other years.
- **Game nights**: everyone who clicks _Interested_ on the event gets pinged 15 minutes before. I start the event on time (which notifies them again) and end it once the voice channel has been empty for a while.
- **Temporary voice channels**: joining the "join to create" channel gives you your own voice channel (e.g. `ᴋᴀᴢᴜᴛᴏ's ᴄʜᴀɴɴᴇʟ`) that you can rename and limit. It's deleted once everyone has left.

Times use the server's time zone (`/settings timezone`, default `Europe/Berlin`).

### Fun

| Command           | What it does                                            |
| ----------------- | ------------------------------------------------------- |
| `/8ball question` | Ask me anything (yes or no, please)                     |
| `/roll [dice]`    | Rolls dice like `d20`, `2d6` or `3d8+2`                 |
| `/coinflip`       | Heads or tails                                          |
| `/trivia`         | A random question with four answers; you get 30 seconds |

### Levels

Members earn XP by chatting (15–25 XP per message, at most once a minute) and by hanging out in voice (10 XP per minute, as long as at least one other non-deafened person is there; the AFK channel doesn't count). Level-ups are announced in the level-up channel.

| Command                             | Who can use it | What it does                                                      |
| ----------------------------------- | -------------- | ----------------------------------------------------------------- |
| `/rank [user]`                      | Everyone       | Shows level, progress, rank and the next reward                   |
| `/leaderboard [page]`               | Everyone       | The members with the most XP                                      |
| `/xp give\|remove user amount`      | Manage Server  | Adjusts someone's XP                                              |
| `/xp reset user`                    | Manage Server  | Sets someone back to zero                                         |
| `/xp rewards add level role`        | Manage Server  | Gives a role at a level, including to members who already qualify |
| `/xp rewards remove level` · `list` | Manage Server  | Removes or shows level rewards                                    |

The whole server levels up too: all XP counts toward a **server level** on a curve 10× as long, shown in a stats channel (e.g. `sᴇʀᴠᴇʀ ʟᴇᴠᴇʟ: 7`) and in `/serverinfo`, with an announcement when it goes up.

Members keep every reward role up to their level, so a level 12 member has both the level 5 and level 10 roles. Reward roles must be **below** Hanabi's role. XP is saved to `storage/levels.json`.

### Server

- If the server turns it on with `/settings restyle`, I restyle new and renamed channels: `off-topic` becomes `ᴏғғ-ᴛᴏᴘɪᴄ`, and a category `💬 chat` becomes `💬「CHAT」`. Giving me access to an existing channel doesn't restyle it.
- Welcomes new members in the welcome channel. With Discord's rules screening on, I wait until they've accepted the rules.
- Keeps a channel named after the member count, e.g. `Users: 128` (or `ᴜsᴇʀs: 128` with restyling on). Discord only allows renaming a channel twice per 10 minutes, so I update it at most every 5 minutes.
- Says hello in the dev channel when I start up.
- Adds 👍 and 👎 to new posts in the suggestions forum, so people can vote.

### Jellyfin

Every 10 minutes I check Jellyfin for new movies and episodes and post them with their poster. A season added at once becomes one post (e.g. `S01E01–E08`). On the first run I only note what's already there, so the existing library isn't announced. Create an API key under _Jellyfin Dashboard → API Keys_.

Posts are in the library's metadata language as set in Jellyfin (German or English; other languages get English). To leave libraries out, list their names in `JELLYFIN_EXCLUDED_LIBRARIES`, e.g. `Kids, Home Videos`. On startup I log which libraries I announce, and warn about names Jellyfin doesn't know.

## Setup

Requires **Node.js 24** or newer. TypeScript runs directly, without a build step.

1. Create an application at the [Discord Developer Portal](https://discord.com/developers/applications) and add a bot.
2. Under **Bot → Privileged Gateway Intents**, enable **Server Members Intent**. The Message Content intent is no longer needed.
3. Invite the bot, replacing `YOUR_CLIENT_ID`:

   ```
   https://discord.com/oauth2/authorize?client_id=YOUR_CLIENT_ID&scope=bot+applications.commands&permissions=18691984059478
   ```

   Then drag Hanabi's role **above** the roles of the members it should be able to moderate, above any level reward roles and above the birthday role.

   With **Public Bot** turned off (under **Bot**), only you can add me, and only to servers where you have Manage Server. To add me to someone else's server, turn it on, send them the link, and turn it off again once I've joined.

4. Configure and start:

   ```sh
   cp .env.example .env   # then fill in at least DISCORD_TOKEN
   npm install
   npm start
   ```

5. In each server, run `/settings show` and pick channels with `/settings channel`.

Slash commands are registered automatically on startup, for every server I'm in.

### Server settings

Each server sets me up on its own with `/settings`, which needs **Manage Server**. Levels, birthdays, warnings and settings are kept per server, so one copy of me can look after several servers.

| Command                               | What it does                                                                                                                                                                 |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/settings show`                      | Shows all settings and warns about permissions I'm missing                                                                                                                   |
| `/settings channel setting [channel]` | Picks the channel for welcomes, the mod log, level-ups, birthdays, suggestions, game nights, "join to create", member count or server level. Leave it empty to turn that off |
| `/settings role setting [role]`       | Picks the birthday role                                                                                                                                                      |
| `/settings name setting [prefix]`     | Changes the prefix of the member count or server level channel                                                                                                               |
| `/settings timezone [zone]`           | Time zone for birthdays and game nights                                                                                                                                      |
| `/settings restyle enabled`           | Gives new and renamed channels small-caps names (off by default)                                                                                                             |

Any feature without a channel is simply off.

### Configuration

| Variable                      | Required | Purpose                                                                 |
| ----------------------------- | -------- | ----------------------------------------------------------------------- |
| `DISCORD_TOKEN`               | yes      | Bot token                                                               |
| `DISCORD_BOT_DEV_CHANNEL_ID`  |          | Where I announce that I'm online                                        |
| `TIMEZONE`                    |          | Time zone for servers that haven't picked one (default `Europe/Berlin`) |
| `DISCORD_JELLYFIN_CHANNEL_ID` |          | Where new Jellyfin items are announced                                  |
| `JELLYFIN_URL`                |          | How I reach Jellyfin, e.g. `http://192.168.1.10:8096`                   |
| `JELLYFIN_API_KEY`            |          | Jellyfin API key                                                        |
| `JELLYFIN_PUBLIC_URL`         |          | Address people open Jellyfin at, for links in posts                     |
| `JELLYFIN_EXCLUDED_LIBRARIES` |          | Libraries not to announce, e.g. `Kids, Home Videos`                     |

These are for the bot as a whole. Jellyfin stays here on purpose: it's your library, so only you decide where it's announced.

Older versions read the server's channels from `.env` too (`DISCORD_WELCOME_CHANNEL_ID` and so on). On the first start I copy them into the settings of the server they belong to. After that they're ignored and can be removed, and `DISCORD_GUILD_ID` isn't needed anymore.

## Running with Docker

The image runs me as an unprivileged user, and levels and reminders are kept in the `storage` volume, so they survive rebuilds.

```sh
cp .env.example .env   # then fill it in
docker compose up -d --build
docker compose logs -f
```

To update, run `git pull && docker compose up -d --build`.

Instead of a `.env` file, the settings can also come from your Docker manager (e.g. stack variables in Dockhand or Portainer, including ones marked as secret). `compose.yaml` passes every setting through to the container.

Only run one copy of me per bot token. Two copies would both react to everything, so you'd get double welcomes and double XP.

To bring over levels and reminders from a previous install, stop the old bot first, then copy its `storage/` folder into the volume before the first start:

```sh
docker compose create
docker compose cp storage/. hanabi:/app/storage/
docker compose up -d
```

## Development

```sh
npm run dev         # restart on file changes
npm test            # unit tests (node:test)
npm run lint:check  # typecheck, ESLint, Prettier and tests
npm run lint:fix    # auto-fix formatting and lint issues
```

To add a command, create a file in `commands/` that exports `{ data, execute } satisfies Command` and add it to `commands/index.ts`.

A new server setting is one entry in `CHANNEL_SETTINGS`, `ROLE_SETTINGS` or `NAME_SETTINGS` in `composables/useSettings.ts`. It shows up in `/settings` by itself; read it with `settingChannel(guild, key)` or `settings.role(guild.id, key)`. A setting for the whole bot goes in `core/config.ts` and under `environment:` in `compose.yaml`, or it won't reach the Docker container.
