# Development backlog (autonomous picks)

Priority top = next recommended slice. Agents: implement one **ready** item per run unless the user says otherwise.

## Ready (good next slices)

| Prio | Item | Why |
|------|------|-----|
| 1 | **Per-system conquest summary on map** | e.g. “4/7 secured”, hyperlane unlock hint, next void wave — ties Cartography + dossier |
| 2 | **Fleet advisory on Void Forge** | Reuse `conquestAssessment`: “+N destroyers → Favorable on selected target” |
| 3 | **Pacification UX** | Progress bar, chronicle on complete; optional credits spend to shorten unrest |
| 4 | **Post-assault debrief card** | Orbital + ground summary before returning to map |

## Later

| Item | Notes |
|------|--------|
| Rival mandate board | Faction pulse + reprisal risk at a glance |
| Event log filters | combat / cartography / rivals |
| Map keyboard shortcuts | fit view, toggle galactic/system |
| Save export/import JSON | playtest backups |
| GitHub Actions CI | `build` + `test:e2e` on PR |
| Merge PR #6 → `main` | When owner approves |

## Done (through checkpoint `playtest-2026-11-28`)

- Map pan/zoom, tutorials, combat briefings, 12-star galaxy, integrated playtest branch
- Imperial Cartography (step 2)
- Conquest dossier, garrisons, pacification, reprisals (step 3)
- Imperial Chronicle tracker strip + next-goal highlight in panel (`playtest-2026-11-28`+)

## Parked

- (Add items the owner says “not now”)