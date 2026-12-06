import { describe, expect, it } from 'vitest'
import { buildEconomyLedger, LEDGER_RESOURCES } from './economyLedger'
import {
  breakdownMatchesLedgerRow,
  buildPlanetProductionBreakdown,
  formatProductionBreakdownAmount,
} from './planetProductionBreakdown'
import { getTechModifiers } from './research'
import {
  buildLateGameBenchmarkPlanets,
  makeResources,
  playerPlanetWithBuildings,
} from './testFixtures'
import { buildLateGameBenchmarkState } from './lateGameBenchmark'

describe('formatProductionBreakdownAmount', () => {
  it('shows em dash for zero', () => {
    expect(formatProductionBreakdownAmount(0)).toBe('—')
    expect(formatProductionBreakdownAmount(-0)).toBe('—')
  })

  it('formats signed integers', () => {
    expect(formatProductionBreakdownAmount(12)).toBe('+12')
    expect(formatProductionBreakdownAmount(-3)).toBe('-3')
  })
})

describe('buildPlanetProductionBreakdown', () => {
  const variedFixtures = [
    playerPlanetWithBuildings(
      [
        { type: 'extractionHub', level: 2 },
        { type: 'solarArray', level: 1 },
        { type: 'alloyFoundry', level: 1 },
      ],
      { id: 'forge-mix', worldDesignation: 'forge', contentment: 42, population: 2400 }
    ),
    playerPlanetWithBuildings([], {
      id: 'retooling-hive',
      type: 'barren',
      worldDesignation: 'hive',
      designationRetooling: 2,
      population: 900,
    }),
    playerPlanetWithBuildings(
      [{ type: 'hydroponics', level: 3 }],
      {
        id: 'agri-prime',
        worldDesignation: 'agri',
        type: 'jungle',
        occupationUnrest: 3,
        population: 4100,
        garrison: 2,
        defenseGrid: 1,
      }
    ),
  ]

  it('matches ledger row nets for varied single-planet fixtures', () => {
    for (const planet of variedFixtures) {
      const mods = getTechModifiers(['deepStrata'])
      const ledger = buildEconomyLedger([planet], mods, 'heavy', 'war-economy')
      const row = ledger.rows.find((candidate) => candidate.planetId === planet.id)
      expect(row).toBeDefined()
      const breakdown = buildPlanetProductionBreakdown({
        planet,
        planets: [planet],
        mods,
        titheRate: 'heavy',
        imperialEdict: 'war-economy',
      })
      expect(breakdown).not.toBeNull()
      expect(breakdownMatchesLedgerRow(breakdown!, row!)).toBe(true)
      for (const resource of LEDGER_RESOURCES) {
        expect(breakdown!.net[resource]).toBeCloseTo(row!.net[resource])
      }
    }
  })

  it('matches ledger row nets for late-game benchmark player worlds', () => {
    const benchmarkState = buildLateGameBenchmarkState()
    const planets = benchmarkState.planets
    const mods = getTechModifiers(benchmarkState.research.researched)
    const ledger = buildEconomyLedger(
      planets,
      mods,
      benchmarkState.titheRate,
      benchmarkState.imperialEdict,
      benchmarkState.resources,
      benchmarkState.treasuryLoan
    )

    const playerWorlds = planets.filter((planet) => planet.owner === 'player')
    expect(playerWorlds.length).toBeGreaterThan(10)

    for (const planet of playerWorlds) {
      const row = ledger.rows.find((candidate) => candidate.planetId === planet.id)
      expect(row).toBeDefined()
      const breakdown = buildPlanetProductionBreakdown({
        planet,
        planets,
        mods,
        titheRate: benchmarkState.titheRate,
        imperialEdict: benchmarkState.imperialEdict,
        stockpile: benchmarkState.resources,
      })
      expect(breakdown).not.toBeNull()
      expect(breakdownMatchesLedgerRow(breakdown!, row!)).toBe(true)
    }
  })

  it('matches ledger with strained foundry inputs and a multi-world stockpile', () => {
    const planets = buildLateGameBenchmarkPlanets(8)
    const stockpile = makeResources({ minerals: 40, energy: 30, food: 50, credits: 200, alloys: 2 })
    const mods = getTechModifiers(['alloyMetallurgy', 'voidLogistics'])
    const ledger = buildEconomyLedger(planets, mods, 'standard', 'none', stockpile)
    for (const planet of planets.filter((p) => p.owner === 'player')) {
      const row = ledger.rows.find((candidate) => candidate.planetId === planet.id)
      const breakdown = buildPlanetProductionBreakdown({
        planet,
        planets,
        mods,
        stockpile,
      })
      expect(breakdownMatchesLedgerRow(breakdown!, row!)).toBe(true)
    }
  })

  it('returns null for non-player worlds', () => {
    const enemy = playerPlanetWithBuildings([], { id: 'rival', owner: 'enemy' })
    expect(
      buildPlanetProductionBreakdown({ planet: enemy, planets: [enemy] })
    ).toBeNull()
  })
})