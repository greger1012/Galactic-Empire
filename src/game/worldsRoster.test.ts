import { describe, expect, it } from 'vitest'
import { breakdownMatchesLedgerRow, buildPlanetProductionBreakdown } from './planetProductionBreakdown'
import { breakdownCycleMatchesSimulation, buildPlanetContentmentBreakdown } from './planetContentmentBreakdown'
import { buildContentmentEnemyContext } from './contentment'
import { getTechModifiers } from './research'
import { buildLateGameBenchmarkPlanets, makePlanet, playerPlanetWithBuildings } from './testFixtures'
import { buildLateGameBenchmarkState } from './lateGameBenchmark'
import { createInitialState } from './initialState'
import {
  buildWorldsRoster,
  filterWorldsRosterRows,
  rosterTotalsMatchLedger,
  sortWorldsRosterRows,
} from './worldsRoster'

describe('buildWorldsRoster', () => {
  const initial = createInitialState()

  it('includes only player-owned worlds', () => {
    const enemy = makePlanet({ id: 'enemy-1', owner: 'enemy', name: 'Hostile' })
    const player = playerPlanetWithBuildings([], { id: 'mine-1', name: 'Colony' })
    const { rows } = buildWorldsRoster({
      planets: [enemy, player],
      starSystems: initial.starSystems,
    })
    expect(rows.map((row) => row.planetId)).toEqual(['mine-1'])
  })

  it('matches production and contentment breakdown helpers per row', () => {
    const planet = playerPlanetWithBuildings(
      [{ type: 'extractionHub', level: 2 }],
      { id: 'probe-world', contentment: 44, occupationUnrest: 2 }
    )
    const mods = getTechModifiers(['deepStrata'])
    const { rows, ledger } = buildWorldsRoster({
      planets: [planet],
      starSystems: initial.starSystems,
      mods,
      titheRate: 'standard',
    })
    expect(rows).toHaveLength(1)
    const row = rows[0]!
    const ledgerRow = ledger.rows[0]!
    const production = buildPlanetProductionBreakdown({
      planet,
      planets: [planet],
      mods,
      titheRate: 'standard',
    })
    expect(production).not.toBeNull()
    expect(breakdownMatchesLedgerRow(production!, ledgerRow)).toBe(true)
    expect(row.net).toEqual(production!.net)

    const ctx = {
      planets: [planet],
      empireNetFood: ledger.cycle.net.food,
      empireNetCredits: ledger.cycle.net.credits,
      mods,
      titheRate: 'standard' as const,
      ...buildContentmentEnemyContext([planet]),
    }
    const contentment = buildPlanetContentmentBreakdown({ planet, ctx })
    expect(contentment).not.toBeNull()
    expect(breakdownCycleMatchesSimulation(contentment!, planet, ctx)).toBe(true)
    expect(row.contentment).toBe(contentment!.current)
    expect(row.contentmentTrend).toBe(contentment!.trend)
  })

  it('totals match imperial ledger per-planet sums', () => {
    const late = buildLateGameBenchmarkState()
    const { rows, ledger } = buildWorldsRoster({
      planets: late.planets,
      starSystems: late.starSystems,
      mods: getTechModifiers(late.research.researched),
      titheRate: late.titheRate,
      imperialEdict: late.imperialEdict,
      stockpile: late.resources,
      treasuryLoan: late.treasuryLoan,
      warWeariness: late.warWeariness,
    })
    expect(rosterTotalsMatchLedger(rows, ledger)).toBe(true)
    for (const row of rows) {
      const ledgerRow = ledger.rows.find((candidate) => candidate.planetId === row.planetId)
      expect(ledgerRow).toBeDefined()
      for (const resource of ['minerals', 'energy', 'food', 'credits', 'alloys'] as const) {
        expect(row.net[resource]).toBeCloseTo(ledgerRow!.net[resource])
      }
    }
  })

  it('covers many player worlds from late-game benchmark planets', () => {
    const planets = buildLateGameBenchmarkPlanets(52)
    const { rows } = buildWorldsRoster({
      planets,
      starSystems: createInitialState().starSystems,
    })
    const playerCount = planets.filter((p) => p.owner === 'player').length
    expect(rows).toHaveLength(playerCount)
    expect(playerCount).toBeGreaterThan(40)
  })
})

describe('sortWorldsRosterRows', () => {
  const rows = buildWorldsRoster({
    planets: [
      playerPlanetWithBuildings([], { id: 'b-world', name: 'Bravo' }),
      playerPlanetWithBuildings([], { id: 'a-world', name: 'Alpha' }),
    ],
    starSystems: createInitialState().starSystems,
  }).rows

  it('sorts by name ascending with stable tie order', () => {
    const sorted = sortWorldsRosterRows(rows, 'name', 'asc')
    expect(sorted.map((r) => r.planetId)).toEqual(['a-world', 'b-world'])
  })

  it('keeps stable relative order for equal sort keys', () => {
    const tied = rows.map((row) => ({ ...row, population: 1000 }))
    const sorted = sortWorldsRosterRows(tied, 'population', 'asc')
    expect(sorted.map((r) => r.planetId)).toEqual(['b-world', 'a-world'])
  })
})

describe('filterWorldsRosterRows', () => {
  const { rows } = buildWorldsRoster({
    planets: [
      playerPlanetWithBuildings([], { id: 'terra-prime', name: 'Helios Prime' }),
    ],
    starSystems: createInitialState().starSystems,
  })

  it('filters by world name or star system', () => {
    expect(filterWorldsRosterRows(rows, 'helios').length).toBe(1)
    expect(filterWorldsRosterRows(rows, 'corridor').length).toBe(1)
    expect(filterWorldsRosterRows(rows, 'missing')).toHaveLength(0)
  })
})