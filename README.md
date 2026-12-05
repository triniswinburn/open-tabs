# Open tabs

A conversation game for remote teams: every question opens one more tab. About 45 minutes, played from each person's own laptop.

Live site: https://triniswinburn.github.io/open-tabs/

The game works in English and Spanish. Each person picks their language with the EN / ES buttons in the header (it starts in the browser's language and is remembered on that device), so a mixed team can play together, each reading their own language.

Flow: lobby, topic vote, warm-up (this or that), deep dive (cards and sparks), hot or not (rate statements from 1 to 5), closing (thank-you notes), summary.

The content (themes, warm-up pairs, deep dive cards and hot or not statements) lives in `content.json`. The game loads it when it opens. `index.html` also keeps a copy as a fallback, used only if `content.json` can't be loaded or is invalid. Don't edit that copy by hand: run `node scripts/sync-fallback.mjs` after changing `content.json` (a check on pull requests fails if they differ). Each theme has `pairs` (warm-up, 5), `deep` (deep dive cards, 12) and `hot` (hot or not statements, 6, of which 5 are used). Keep the theme `id` values unchanged.

The Spanish content lives in `content.es.json`, with the same themes, in the same order, with the same number of items. Item N in Spanish must be the translation of item N in English, because everyone in a room shares the same game state by position. If the Spanish file is missing or doesn't line up, Spanish players see the Spanish interface with the English cards. Check it with `node scripts/check-translation.mjs` (it also runs on pull requests). The texts of the interface (buttons, messages) live in the `STR` table near the top of the script in `index.html`.

It's a single static file (`index.html`), so it runs on GitHub Pages. Real-time sync uses Firebase Realtime Database through its REST API (no SDK, no build step).

## Try it now (demo mode)

Open `index.html` in two tabs of the same browser. Host in one, join with the code in the other. Demo mode only syncs between tabs of one browser.

## Go live (about 5 minutes, one time)

1. Go to https://console.firebase.google.com and create a project (you can skip Analytics).
2. Build, Realtime Database, Create database. Pick a region close to most of the team.
3. Open the Rules tab, paste the contents of `database.rules.json` (in this repo) and publish.

   What these rules do: only valid 4-letter room codes can be read or written, and nobody can list all rooms. A room stops accepting changes 24 hours after it was created (it can still be deleted), and its creation time can't be changed. A room must have a host, a creation time and a valid stage. Stages, topics, answers, ratings, votes and player fields are checked, and names and notes have length limits. The limit of 18 players per room is enforced by the app, not by the rules. Anyone who knows a room code can still read and write that room, so share codes only with your team.

   Keep the rules in the console and `database.rules.json` the same. If you change one, change the other. The topic ids in the rules must match the theme `id` values in `content.json`.
4. Copy the database URL (looks like `https://your-project-default-rtdb.firebaseio.com`).
5. In `index.html`, set `const FIREBASE_URL = "your url here";` (already done for this project).

## Publish on GitHub Pages

1. Create a repo and push `index.html` and this README. Everything else (including the favicon) is inside `index.html`.
2. Settings, Pages, Deploy from a branch, `main`, `/ (root)`.
3. Share the Pages URL (here: https://triniswinburn.github.io/open-tabs/).

## Running a session

1. The host opens the site, picks the number of players (up to 18) and creates a room.
2. Everyone else opens the invite link (or enters the 4-letter code).
3. The host moves the group forward. Everyone votes, picks and writes from their own screen.
4. In the deep dive, each card has one person with the turn. Only that person sees the buttons. The host has a separate "Host controls" row to skip ahead.

## Monthly content refresh

A GitHub Action (`.github/workflows/update-content.yml`) runs on the 1st of every month. It asks Claude for fresh cards, statements and pairs (with their Spanish translation), replaces the oldest items in `content.json` and `content.es.json` and opens a pull request. Nothing goes live until you review and merge it.

One-time setup:

1. Add your Anthropic API key as a repository secret named `ANTHROPIC_API_KEY` (Settings, Secrets and variables, Actions).
2. Turn on Settings, Actions, General, Workflow permissions, "Allow GitHub Actions to create and approve pull requests".

Good to know:

- To run it now, go to the Actions tab, pick "Monthly content refresh" and choose Run workflow.
- Time-sensitive themes (AI at work, Tech we love, Hot takes) change more each month than the rest. Edit the `PLAN` table in `scripts/update-content.mjs` to change how many items rotate.
- The script checks length, tone rules and duplicates, in both languages. If a theme's new items (or their translation) fail the checks, that theme is skipped in both languages.
- The script asks Claude to use web search for current trends. If web search isn't available for your account, it retries without it and relies on the model's own knowledge.
- To test without calling the API: `node scripts/update-content.mjs --mock response.json`.
- If the API key expires, the Action fails and you will see the error in the Actions tab.

## Cleaning up old rooms

Browsers can't list rooms (by design), so a GitHub Action (`.github/workflows/cleanup-rooms.yml`) runs every day and deletes rooms older than 24 hours, plus any room without a creation time. It uses a Firebase service account, which bypasses the rules.

One-time setup:

1. In the Firebase console, go to Project settings, Service accounts, Generate new private key. This downloads a JSON file.
2. Add two repository secrets (Settings, Secrets and variables, Actions): `FIREBASE_SERVICE_ACCOUNT` (the full contents of that JSON file) and `FIREBASE_URL` (the database URL from step 4 above).
3. Run it once by hand from the Actions tab with "Only list what would be deleted" checked, and read the log before letting it delete anything.

To test from your machine: `FIREBASE_URL=... FIREBASE_SERVICE_ACCOUNT='{...}' node scripts/cleanup-rooms.mjs --dry-run`. Don't commit the key file.

## Notes

- Timing: each stage shows a soft timer in the header (vote 5 min, warm-up 7, deep dive 15, hot or not 8, closing 5). It turns orange when the group goes over. Nothing moves on its own.
- Clocks: times that everyone shares (who is present, stage timers, when a room was created) use Firebase's server clock, so a laptop with the wrong time doesn't affect the room.
- Connection drops: your clicks and votes stay on your screen and wait in a queue. They are sent in order as soon as the connection is back (you see "Back online"). A change the database rules refuse is dropped, the room reloads from the server and you see "That change couldn’t be saved."
- Blocked browser storage (private windows, strict settings): the game still works. The only thing lost is rejoining after a refresh.
- Host away: if the host has been gone for 2 minutes, anyone in the room sees "Take over as host".
- Late joiners: new people can join at any point until the host finishes the session. They land on whatever step the group is on. After the session ends, only people already in the room can rejoin.
- Deleting data: when the session ends, the host can choose "Delete room data". Rooms created from a browser are also deleted by that browser after 24 hours, the next time the site is opened there. Rooms that nobody deletes are removed by the daily cleanup Action (see above).
- Data stored: first names, animal choice, votes, picks, follow-ups and notes.
- Test the network beforehand if people join from a corporate network: it needs access to `*.firebaseio.com` and `fonts.googleapis.com`.
- Refreshing the page rejoins the room. Joining again with the same name also restores your seat.
