# Fan Game Change Log — Server (`pokemon-showdown`)

This file records **every** change this fork makes on top of Smogon's Pokémon Showdown, so the project can be picked up again after any break.

- **Baseline:** Smogon `master` @ `7aa073fb2` (2026-12-04). Everything not listed below is stock Showdown.
- **Companion log:** `pokemon-showdown-client/FANGAME_CHANGES.md` (client-side changes).
- **Earlier work (before 2026-12-05):** archived, not lost. See [Archive](#archive) at the bottom.

## How to add an entry

Add new entries at the **top** of the log, in the same commit as the change. One entry per logical change:

```markdown
### YYYY-MM-DD — Short title
**Why:** design intent (cite the master reference section if there is one).
**What changed:** behavior in plain words, the way a player would notice it.
**Files:** `path/one.ts` (what in it), `path/two.ts` (what in it).
**Client counterpart:** link to the client entry, or "none".
**How to verify:** command, test, or in-game steps that prove it works.
**Notes / gotchas:** anything surprising, follow-ups, known gaps.
```

Keep the **Current state** section below up to date as well. It's the quick "where is the project right now" summary.

---

## Current state

- Fork is stock Smogon. No custom formats, mechanics, or data yet.
- Local clone is a fresh clone (2026-12-05) with `core.autocrlf=false`. `config/config.js` is the auto-generated stock default.
- Admins (local, gitignored `config/usergroups.csv`): **TesterPorygon** and **TesterRotom**, both `~` (Administrator).
- Local launchers: Desktop `Showdown - TesterPorygon.bat` and `Showdown - Both Testers.bat`, which wrap `tools/fangame/launch-local.ps1`. The older Desktop bats (`launch-showdown*.bat`, `run-bots.bat`) are pre-reset and point at the removed `testclient.html`; don't use them.
- The VPS (216.128.131.227) is still running the OLD archived build on purpose. Don't run `Update VPS Server.bat` until it's changed from `git pull` to `git fetch` + `git reset --hard origin/master`.

---

## Log

### 2026-12-05 — Client builds its data from this fork; launcher warns about unpushed changes
**Why:** the client's teambuilder/tooltip data is now built from this repo **on GitHub** (client log, same date: "Build client data from our server fork"). So a server change only shows in the client once it's pushed, which is the user's deliberate rule to keep everything pushed and documented.
**What changed:** `launch-local.ps1` now checks both repos after building, for uncommitted files and for commits not yet on GitHub (`@{u}..HEAD`). If any exist, it prints a yellow warning: the server will run the local changes, but the teambuilder/tooltips won't show them until they're committed, pushed, and logged. It repeats a reminder at the end and keeps the window open. It only warns; launching continues.
**Files:** `tools/fangame/launch-local.ps1` (`Get-UnpushedNote` + warning block before "Starting server", reminder at the end).
**Client counterpart:** client log, same date.
**How to verify:** edit any tracked file without committing and run a launcher bat. You should see "WARNING: local changes not on GitHub". (Verified: it reported the uncommitted launcher/build-indexes edits before this commit.)
**Workflow from here:** change server data → add a `FANGAME_CHANGES.md` entry → commit → push → run the bat (the client rebuild picks up the pushed data).

### 2026-12-05 — Launcher: serve client with the login-relay dev server
**Why:** auto-login failed with "Wrong password" because browsers block the test client's direct requests to Smogon's login server (no CORS headers). Full diagnosis is in the client log, same date.
**What changed:** `launch-local.ps1` now starts the client with `node build-tools\fangame-dev-server.js 8080` instead of `npx http-server -a 127.0.0.1 -p 8080 -c-1`. The dev server keeps the same 127.0.0.1-only, no-cache behavior and adds the login relay.
**Files:** `tools/fangame/launch-local.ps1` (the "Showdown Client" `Start-Process` line).
**Client counterpart:** client log, "Fix auto-login (Wrong password): local login relay".
**How to verify:** run a launcher bat. The "Showdown Client" window shows `Fan-game dev server: http://localhost:8080/` and `[relay] ... -> 200` lines as the windows log in.
**Notes / gotchas:** the passwords in `testclient-key.js` were never wrong; the requests just never reached Smogon.

### 2026-12-05 — Tester admin accounts + one-click local launchers
**Why:** quick local testing as TesterPorygon alone, or as TesterPorygon vs TesterRotom in two windows, with both accounts as server admins.
**What changed:**
- **Admins:** created the gitignored local `config/usergroups.csv` with `TesterPorygon,~` and `TesterRotom,~`, the same as the pre-reset setup. It's not in git: if the clone is ever recreated, re-create this file.
- **`tools/fangame/launch-local.ps1`** (new, version-controlled). It runs these steps:
  1. Stops whatever is listening on ports 8000/8080.
  2. Unless `-SkipBuild` is passed: `git pull --ff-only` + `node build` on the server, and `git pull --ff-only` + `node build full` on the client.
  3. Opens a "Showdown Server" window (`node pokemon-showdown 8000`) and a "Showdown Client" window (`npx --yes http-server -a 127.0.0.1 -p 8080 -c-1`, serving the client repo root).
  4. Waits until both ports answer.
  5. For each profile, closes that profile's previous Brave window, then opens Brave with an isolated profile folder (`C:\ShowdownProfiles\TesterPorygon` / `TesterRotom`) at `autologin.html?~~localhost:8000#<profile>`. With two profiles the windows open side by side.
- **Desktop wrappers** (local, not in git): `Showdown - TesterPorygon.bat` (`-Profiles porygon`) and `Showdown - Both Testers.bat` (`-Profiles porygon,rotom`). Extra arguments pass through, e.g. `-SkipBuild`.
**Files:** `tools/fangame/launch-local.ps1` (new); local only: `config/usergroups.csv`, the two Desktop `.bat` files.
**Client counterpart:** client log, same date (auto-login hook, `autologin.html`, connection fix).
**How to verify:** run either bat. The server/client windows open and the Brave window(s) log in. In a chat room, `/groups` or a `~` next to the name confirms admin.
**Notes / gotchas:**
- `-a 127.0.0.1` matters: the client's `config/testclient-key.js` holds passwords, and without it http-server would expose them to the local network. The pre-reset bat had that exposure.
- New browser profile folders were used on purpose. The old `C:\ShowdownProfiles\Porygon` / `Rotom` folders hold pre-reset sessions and teams and are left untouched.
- `-Profiles porygon,rotom` arrives as a single string through `powershell -File`; the script splits on commas.
- To add another tester: add an entry to `$ProfileDirs` in the script and to `SHOWDOWN_AUTO_LOGINS` in the client's `config/testclient-key.js`.

### 2026-12-05 — Full local wipe: fresh re-clone from GitHub
**Why:** a true ground-up reset with no leftovers. The force-reset alone still left gitignored local files from the old project.
**What changed:**
- The old local folder was deleted and replaced with a fresh `git clone` of the fork, plus an `upstream` remote (Smogon).
- Everything gitignored that the old folder held went to the archive (`server-local/`) before deletion: `config/` with admin accounts, `logs/` (chat logs and modlog), `databases/` (offline PMs), and the analytics DBs.
- Set `core.autocrlf=false` locally. With Windows' default `true`, files check out with CRLF line endings, which breaks the client's translation build.
- Rebuilt with `npm ci` + `node build`.
**Files:** none in the repo (local setup only); this log entry.
**Client counterpart:** client log, same date.
**How to verify:** `git status --short --ignored` shows only stock generated files (`dist/`, `node_modules/`, default `config/config.js`, runtime `logs/`). Running `git config core.autocrlf` should print `false`.
**Notes / gotchas:** admin accounts are gone. To make yourself admin, create `config/usergroups.csv` with a line like `YourName,~`.

### 2026-12-05 — Fresh start: reset fork to upstream Smogon
**Why:** the design had changed a lot during a long break, and the old codebase had become hard to navigate. Starting over from a clean base, with careful documentation this time.
**What changed:** `master` was force-reset to Smogon `master` @ `7aa073fb2`. All earlier custom work was removed from this repo (it's archived; see below). The Claude worktrees, stale `dist/` and old analytics logs were deleted locally. The local gitignored `config/` folder was kept.
**Files:** entire repo (reset); added `FANGAME_CHANGES.md`.
**Client counterpart:** client reset the same day (see client log).
**How to verify:** `git rev-list --count upstream/master..origin/master` → `1` (just this changelog commit).
**Notes / gotchas:** the Desktop launch bat still works but now starts stock Showdown, which has no "Testing Standard" format. `Update VPS Server.bat` would pull this clean code onto the VPS too.

---

## Archive

All work before 2026-12-05 (the champions-mod hijack, Testing Standard, SP system, Cosmic type, Domains, status reworks, about 140 custom abilities, analytics, the two-item system, and more) is preserved in three places:

1. **GitHub:** `blueberrycherry0913-lab/pokemon-showdown-archive` (private). It has `master` plus the Claude worktree branches and `archive/stash-leek-wip`.
2. **Local:** `C:\Users\primo\Documents\PokemonFanGame-Archive-2026-12-05\`. It has git bundles, gitignored config, the analytics DBs, design docs, bats, and a README.
3. **Technical record:** the old handoff at `...Archive-2026-12-05\notes\CLAUDE.md`. It explains how each old system worked.

To reuse an old piece: `git fetch https://github.com/blueberrycherry0913-lab/pokemon-showdown-archive.git master:refs/remotes/archive/master`, then `git show archive/master:<path>`. When old code is brought back, log it here as a normal entry and note that it came from the archive.
