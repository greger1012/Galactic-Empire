import { describe, expect, it } from 'vitest'
import {
  buildEconomyLedger,
  computePlanetPreEmpireProduction,
  LEDGER_RESOURCES,
} from './economyLedger'
import { calculateResourceCycleDeltas } from './engine'
import {
  CONTENTMENT_RIOTS_PENALTY_MULT,
  CONTENTMENT_RIOTS_THRESHOLD,
} from './contentment'
import { getTechModifiers } from './research'
import { playerPlanetWithBuildings } from './testFixtures'

function expectLedgerMatchesCycle(
  planets: Parameters<typeof buildEconomyLedger>[0],
  mods = getTechModifiers([]),
  titheRate: Parameters<typeof buildEconomyLedger>[2] = 'standard'
) {
  const ledger = buildEconomyLedger(planets, mods, titheRate)
  const cycle = calculateResourceCycleDeltas(planets, mods, titheRate)

  for (const resource of LEDGER_RESOURCES) {
    expect(ledger.cycle.production[resource]).toBeCloseTo(cycle.production[resource])
    expect(ledger.cycle.consumption[resource]).toBeCloseTo(cycle.consumption[resource])
    expect(ledger.cycle.net[resource]).toBeCloseTo(cycle.net[resource])
    expect(ledger.totals.finalOutput[resource]).toBeCloseTo(cycle.production[resource])
    expect(ledger.totals.consumption[resource]).toBeCloseTo(cycle.consumption[resource])
    expect(ledger.totals.net[resource]).toBeCloseTo(cycle.net[resource])
  }

  const sumFinal = LEDGER_RESOURCES.reduce(
    (acc, r) => {
      acc[r] = ledger.rows.reduce((s, row) => s + row.finalOutput[r], 0)
      return acc
    },
    { minerals: 0, energy: 0, food: 0, credits: 0, alloys: 0 }
  )
  for (const resource of LEDGER_RESOURCES) {
    expect(sumFinal[resource]).toBeCloseTo(ledger.totals.finalOutput[resource])
  }
}

describe('buildEconomyLedger totals', () => {
  it('matches calculateResourceCycleDeltas for default mandate', () => {
    const home = playerPlanetWithBuildings([
      { type: 'extractionHub', level: 1 },
      { type: 'solarArray', level: 1 },
      { type: 'hydroponics', level: 1 },
    ], { id: 'terra-prime', name: 'Helios Prime', contentment: 68 })
    expectLedgerMatchesCycle([home])
  })

  it('matches with forge designation multipliers', () => {
    const forge = playerPlanetWithBuildings(
      [
        { type: 'extractionHub', level: 2 },
        { type: 'solarArray', level: 1 },
      ],
      {
        id: 'forge-1',
        worldDesignation: 'forge',
      }
    )
    expectLedgerMatchesCycle([forge])
    const row = buildEconomyLedger([forge]).rows[0]
    expect(row.multipliers.designation.minerals).toBe(1.25)
    expect(row.multipliers.designation.food).toBe(0.8)
  })

  it('matches while designation retooling is active', () => {
    const retooling = playerPlanetWithBuildings([], {
      id: 'hive-retool',
      worldDesignation: 'hive',
      designationRetooling: 2,
      type: 'barren',
    })
    expectLedgerMatchesCycle([retooling])
    expect(buildEconomyLedger([retooling]).rows[0].multipliers.retooling).toBe(0.65)
  })

  it('matches with a completed great work minerals bonus', () => {
    const foundry = playerPlanetWithBuildings([{ type: 'extractionHub', level: 1 }], {
      id: 'foundry-gw',
      greatWorkId: 'orbital-foundry',
    })
    expectLedgerMatchesCycle([foundry])
    expect(buildEconomyLedger([foundry]).rows[0].multipliers.greatWork.minerals).toBe(1.15)
  })

  it('matches under low contentment riots penalty', () => {
    const unrest = playerPlanetWithBuildings([{ type: 'extractionHub', level: 1 }], {
      id: 'unrest',
      contentment: CONTENTMENT_RIOTS_THRESHOLD - 1,
    })
    expectLedgerMatchesCycle([unrest])
    expect(buildEconomyLedger([unrest]).rows[0].multipliers.contentment).toBe(
      CONTENTMENT_RIOTS_PENALTY_MULT
    )
  })

  it('matches under heavy tithe and tech modifiers', () => {
    const planet = playerPlanetWithBuildings([{ type: 'commandCenter', level: 1 }])
    const mods = getTechModifiers(['deepStrata', 'vitaeGenomics'])
    expectLedgerMatchesCycle([planet], mods, 'heavy')
    const ledger = buildEconomyLedger([planet], mods, 'heavy')
    expect(ledger.empireMultipliers.titheCreditMult).toBe(1.2)
    expect(ledger.empireMultipliers.foodMult).toBeGreaterThan(1)
  })
})

describe('computePlanetPreEmpireProduction breakdown', () => {
  it('applies combined planet multipliers to base output', () => {
    const planet = playerPlanetWithBuildings([{ type: 'extractionHub', level: 1 }], {
      contentment: 80,
    })
    const { baseOutput, multipliers, preEmpireOutput } = computePlanetPreEmpireProduction(planet)
    expect(baseOutput.minerals).toBeGreaterThan(0)
    expect(preEmpireOutput.minerals).toBeCloseTo(
      baseOutput.minerals * multipliers.combinedPlanet
    )
  })

  it('tracks per-world consumption separately from output', () => {
    const a = playerPlanetWithBuildings([{ type: 'solarArray', level: 2 }], { id: 'a' })
    const b = playerPlanetWithBuildings([], { id: 'b', population: 5000 })
    const ledger = buildEconomyLedger([a, b])
    expect(ledger.rows).toHaveLength(2)
    expect(ledger.rows.find((r) => r.planetId === 'b')?.consumption.food).toBeGreaterThan(
      ledger.rows.find((r) => r.planetId === 'a')?.consumption.food ?? 0
    )
  })
})

describe('ledger highlights', () => {
  it('marks the largest producer and drain per resource', () => {
    const miner = playerPlanetWithBuildings([{ type: 'extractionHub', level: 3 }], { id: 'miner' })
    const feeder = playerPlanetWithBuildings([], {
      id: 'feeder',
      population: 12_000,
      type: 'desert',
    })
    const ledger = buildEconomyLedger([miner, feeder])
    expect(ledger.highlights.topProducerId.minerals).toBe('miner')
    expect(ledger.highlights.topDrainId.food).toBe('feeder')
  })
})
