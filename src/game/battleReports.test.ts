import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  appendBattleReport,
  BATTLE_REPORTS_MAX,
  buildBorderRaidReport,
  buildMandateAssaultReport,
  createEmptyBattleReports,
  fleetToShipCounts,
  normalizeBattleReports,
  resetBattleReportIdCounterForTests,
  shipClassLosses,
  type AssaultBattleDraft,
} from './battleReports'
import { createInitialState } from './initialState'
import {
  migrateMandateSaveFile,
  parseMandateSaveJson,
  SAVE_FILE_VERSION,
  buildMandateSaveFile,
} from './saveFile'
import { buildV9MidGameFixture } from './saveFixtures'
import { makeFleet, makePlanet } from './testFixtures'
import { useBattleStore } from '../store/battleStore'
import { useGameStore } from '../store/gameStore'

describe('battleReports helpers', () => {
  beforeEach(() => {
    resetBattleReportIdCounterForTests(0)
  })

  it('computes ship class losses', () => {
    const before = fleetToShipCounts(makeFleet({ scout: 10, frigate: 4 }))
    const after = fleetToShipCounts(makeFleet({ scout: 8, frigate: 2 }))
    expect(shipClassLosses(before, after)).toEqual({
      scout: 2,
      frigate: 2,
      destroyer: 0,
      carrier: 0,
      battleship: 0,
    })
  })

  it('caps stored reports at 20', () => {
    let reports = createEmptyBattleReports()
    for (let i = 0; i < 25; i += 1) {
      const report = buildBorderRaidReport({
        cycle: i,
        planetId: `p-${i}`,
        planetName: `World ${i}`,
        rivalShortName: 'Rival',
        breached: false,
        defenseGridLevel: 1,
        garrisonLevel: 1,
      })
      reports = appendBattleReport(reports, report)
    }
    expect(reports).toHaveLength(BATTLE_REPORTS_MAX)
    expect(reports[0]!.locationName).toBe('World 24')
    expect(reports[BATTLE_REPORTS_MAX - 1]!.locationName).toBe('World 5')
  })
})

describe('mandate assault report capture', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    })
    resetBattleReportIdCounterForTests(0)
    useGameStore.getState().resetGame()
    useBattleStore.getState().endBattle()
  })

  it('records a report when an assault is won', () => {
    const enemy = makePlanet({
      id: 'conquest-target',
      name: 'Ashhold',
      owner: 'enemy',
      defenseRating: 28,
      enemyFaction: 'kryll',
    })
    const fleet = makeFleet({ scout: 10, frigate: 4, destroyer: 2 })
    useGameStore.setState({
      fleet,
      planets: [enemy],
      pendingAssaultDraft: {
        planetId: 'conquest-target',
        planetName: 'Ashhold',
        enemyFactionId: 'kryll',
        cycle: 3,
        playerFleetBefore: fleetToShipCounts(fleet),
        fleetBattleDoctrine: 'balanced',
        veterancyXpBefore: 0,
        veterancyRankBefore: 'green',
        defenseRating: 28,
        defenderLegionsBefore: 12,
        forecast: { successChance: 0.55, expectedLosses: fleetToShipCounts(makeFleet({ scout: 1 })) },
      },
    })

    useGameStore.getState().completeBattle('conquest-target', 1)

    const reports = useGameStore.getState().battleReports
    expect(reports).toHaveLength(1)
    expect(reports[0]).toMatchObject({
      kind: 'mandateAssault',
      locationName: 'Ashhold',
      outcome: 'victory',
      conquered: true,
      playerFleetBefore: fleetToShipCounts(fleet),
      forecast: { successChance: 0.55 },
    })
    expect(reports[0]!.playerFleetAfter.scout).toBeLessThan(fleet.scout)
  })
})

describe('battleReports save migration', () => {
  it('migrates v9 saves to empty battle reports', () => {
    const v9 = buildV9MidGameFixture()
    expect(v9.state.battleReports).toBeUndefined()
    const migrated = migrateMandateSaveFile(v9)
    expect(migrated.version).toBe(SAVE_FILE_VERSION)
    expect(migrated.state.battleReports).toEqual(createEmptyBattleReports())
  })

  it('round-trips battle reports through export and import', () => {
    const state = createInitialState()
    const draft: AssaultBattleDraft = {
      planetId: 'kryll-prime',
      planetName: 'Kryll Prime',
      cycle: 2,
      playerFleetBefore: fleetToShipCounts(state.fleet),
      fleetBattleDoctrine: 'balanced',
      veterancyXpBefore: 0,
      veterancyRankBefore: 'green',
      defenseRating: 20,
    }
    const report = buildMandateAssaultReport({
      draft,
      playerFleetAfter: state.fleet,
      veterancyXpAfter: 1,
      outcome: 'victory',
      conquered: true,
    })
    state.battleReports = [report]
    const parsed = parseMandateSaveJson(JSON.stringify(buildMandateSaveFile(state)))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.file.state.battleReports).toEqual(normalizeBattleReports([report]))
  })
})