# Development backlog (autonomous picks)

Priority top = next recommended slice. Agents: implement one **ready** item per run unless the user says otherwise.

## Ready (good next slices)

| Prio | Item | Why |
|------|------|-----|
| 1 | **`npm run lint` in CI** | oxlint already in package.json |
| 2 | **Import save error toast copy** | clearer failed JSON / version mismatch UX |

## Done (through merge PR #6 → `main`, Nov 28 2026)

- Full integrated playtest line on **`main`** (was `cursor/integrated-playtest-8267`)
- Map pan/zoom, tutorials, combat briefings, 12-star galaxy
- Imperial Cartography (step 2)
- Conquest dossier, garrisons, pacification, reprisals (step 3)
- Imperial Chronicle tracker strip + next-goal highlight
- Per-system conquest banner + galactic node hold counts
- Fleet commission advisory on Void Forge
- Pacification progress UI, chronicle on complete, rush stabilizers edict
- Post-assault debrief card
- Rival mandate board
- Event log category filters
- Map keyboard shortcuts (F fit, G/S toggle views)
- Mandate save export/import JSON
- GitHub Actions CI (`build` + Playwright smoke; Ubuntu 24.04 runner pin)
- Merge PR #6 → `main`

## Historical checkpoint

- Tag `playtest-2026-11-28` → gameplay baseline before later slices (pre-chronicle stack on integrated tip at `f89da12`)
- Tag `playtest-main-2026-11-28` → first full playtest merge on `main` (after PR #6)

## Parked

- (Add items the owner says “not now”)