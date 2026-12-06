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
- Local clone is a fresh clone (2026-12-05) with `core.autocrlf=false`. `config/config.js` is the auto-generated stock default. There's no `usergroups.csv`, so no admin accounts exist yet.
- The VPS (216.128.131.227) is still running the OLD archived build on purpose. Don't run `Update VPS Server.bat` until it's changed from `git pull` to `git fetch` + `git reset --hard origin/master`.

---

## Log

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
