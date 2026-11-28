# Autonomous iteration (minimal input from owner)

This doc is for **you** and for **Cloud Agents** continuing Galactic Empire without daily standups.

## Is “continuous development” possible?

**In practice:** Cursor agents work in **sessions** (each chat/agent run), not as a 24/7 daemon on your machine. You can get close to “minimal input” by:

1. **Periodic agent runs** — e.g. weekly Cloud Agent on `cursor/integrated-playtest-8267` with: “Pull backlog item 1 from `docs/BACKLOG.md`, implement, test, PR.”
2. **Cursor Automations** (if enabled on your team) — trigger an agent when you want a batch of work.
3. **This file + `BACKLOG.md`** — so each new run does not re-debate priorities.

You stay out of the loop unless you want to; the agent only **pings you for big decisions** (see below).

## Default branch for work

- **Implement on:** `cursor/integrated-playtest-8267` or feature branches `cursor/<name>-8267` off that line.
- **Do not assume `main` is current** until PR #6 (or successor) is merged.
- **Restore baseline:** `docs/PROJECT_CHECKPOINT.md` and tag `playtest-2026-11-28`.

## When the agent should message you (big changes)

Flag the owner **before or in the same PR** when planning:

- Merging to `main` or changing default playtest branch
- Save format / migration breaking old `galactic-empire-save-v2` saves
- Removing or heavily simplifying combat, tutorial, or galaxy map
- New always-on monetization, accounts, or external services
- Large scope (>~400 LOC) redesign of core loop (economy, victory, combat resolution)

**No need to ask** for: UI panels, copy, balance tweaks, new optional systems, tests, docs, backlog items explicitly marked ready in `BACKLOG.md`.

## Each agent run (checklist)

1. Read `docs/PROJECT_CHECKPOINT.md` (know restore point).
2. Read `docs/BACKLOG.md` — take top **ready** item unless user message overrides.
3. Branch `cursor/<short-name>-8267` from integrated playtest.
4. `npm run build` && `npm run test:e2e` before push.
5. PR base: `cursor/integrated-playtest-8267` (merge into playtest line; update #6 description if useful).
6. Short user-facing summary: what changed, how to try, link to PR.

## Owner override

Any time: “stop autonomous theme X”, “revert to `playtest-2026-11-28`”, or “do backlog item 3 next” — that overrides `BACKLOG.md` for that run.