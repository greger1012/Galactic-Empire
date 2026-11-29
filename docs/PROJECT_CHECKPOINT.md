# Project checkpoint — restore here

Use this file if you want the game **exactly as it was** before later autonomous work (or any branch you do not like).

## Current production line (Nov 28, 2026)

| Item | Value |
|------|--------|
| **Branch** | `main` |
| **Merge commit** | `9bd4130` (PR #6 integrated playtest) |
| **Git tag** | `playtest-main-2026-11-28` (post-merge `main`) |
| **Older baseline** | tag `playtest-2026-11-28` → `f89da12` |

## Historical integrated branch (pre-merge)

| Item | Value |
|------|--------|
| **Branch** | `cursor/integrated-playtest-8267` |
| **Checkpoint commit** | `f89da121616f502322fd463ce24479f0486a7170` |
| **Git tag** | `playtest-2026-11-28` (same commit) |

### Restore commands

```bash
git fetch origin --tags
git checkout playtest-2026-11-28
# optional: branch for local work
git checkout -b my-restored-playtest
npm install && npm run dev
```

Or pin the branch without tags:

```bash
git fetch origin cursor/integrated-playtest-8267
git checkout f89da121616f502322fd463ce24479f0486a7170
```

---

## What this checkpoint includes

Stack merged into `cursor/integrated-playtest-8267` at this commit:

| Area | Features |
|------|----------|
| **Core** | Browser empire sim, ticks, buildings, fleet, research, tactical orbital + ground combat |
| **Map UX** | Pan/zoom, galactic + star system views, 12 systems, hyperlanes |
| **Onboarding** | Warden tutorial (7 steps), combat briefings (orbital doctrine/tactical, ground) |
| **Multi-star (step 2)** | Imperial Cartography panel, mandate focus, map callouts, active system in resource bar |
| **Conquest depth (step 3)** | Conquest dossier, sibling garrison aegis, doctrine hint, pacification cycles, faction reprisals |
| **Quality** | `npm run build`, Playwright smoke e2e |

### Related PRs at checkpoint time

- **#6** integrated playtest (target: `main`) — includes #7 + #8 merged into branch
- **#7** galactic progression — merged into integrated branch
- **#8** combat conquest depth — merged into integrated branch
- **#2–#5** — older feature PRs; superseded by #6 line for playtest

### Superseded by `main` (post PR #6)

Chronicle tracker, fleet advisory, save export, rival board, and related slices shipped on `main`; see `docs/BACKLOG.md` done list.

---

## Before trusting a newer state

1. Note the new commit SHA (`git rev-parse HEAD`).
2. If you dislike it: checkout `playtest-2026-11-28` or SHA above.
3. To freeze a *new* good state: `git tag -a playtest-YYYY-MM-DD -m "…"` and `git push origin playtest-YYYY-MM-DD`.