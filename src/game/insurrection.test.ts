import { describe, expect, it } from 'vitest'
import { calculateResourceCycleDeltas } from './engine'
import { buildEconomyLedger, computePlanetConsumption } from './economyLedger'
import {
  GARRISON_BASE_CREDIT_COST,
  GARRISON_MAX_LEVEL,
  GARRISON_UPKEEP_CREDITS_PER_LEVEL,
  HOMEWORLD_INSURRECTION_CAP,
  HOMEWORLD_PLANET_ID,
  INSURRECTION_DECAY,
  INSURRECTION_RIOTS_GAIN,
  INSURRECTION_UNREST_GAIN,
  garrisonUpkeepCredits,
  getGarrisonRaiseCost,
  getInsurrectionDelta,
  migratePlanetsInsurrection,
  resolvePlanetGarrison,
  resolvePlanetInsurrection,
  revoltPlanet,
  tickPlanetInsurrection,
} from './insurrection'
import { getTechModifiers } from './research'
import { makeEnemySibling, makePlanet, playerPlanetWithBuildings } from './testFixtures'
import type { Planet } from './types'

const NONE = { imperialEdict: 'none' as const }
const MARTIAL = { imperialEdict: 'martial-law' as const }

function colony(extra: Partial<Planet>) {
  return makePlanet({ id: 'colony', owner: 'player', name: 'Dim Reach', ...extra })
}

describe('insurrection gain and decay per contentment band', () => {
  it('gains the riots amount while the populace riots', () => {
    const result = tickPlanetInsurrection(colony({ contentment: 5, insurrection: 10 }), NONE)
    expect(result.insurrection).toBe(10 + INSURRECTION_RIOTS_GAIN)
    expect(result.revolted).toBe(false)
  })

  it('gains a little in the unrest band', () => {
    const result = tickPlanetInsurrection(colony({ contentment: 20, insurrection: 10 }), NONE)
    expect(result.insurrection).toBe(10 + INSURRECTION_UNREST_GAIN)
  })

  it('decays in calmer bands and floors at zero', () => {
    for (const contentment of [40, 60, 90]) {
      expect(
        tickPlanetInsurrection(colony({ contentment, insurrection: 30 }), NONE).insurrection
      ).toBe(30 - INSURRECTION_DECAY)
      expect(tickPlanetInsurrection(colony({ contentment, insurrection: 3 }), NONE).insurrection).toBe(0)
    }
  })

  it('leaves calm worlds without a meter untouched at zero', () => {
    const planet = colony({ contentment: 60 })
    expect(resolvePlanetInsurrection(planet)).toBe(0)
    expect(tickPlanetInsurrection(planet, NONE)).toEqual({ insurrection: 0, revolted: false, alert: null })
  })

  it('ignores non-player worlds', () => {
    const rival = makeEnemySibling('rival')
    expect(tickPlanetInsurrection({ ...rival, insurrection: 99 }, NONE).revolted).toBe(false)
  })
})

describe('garrison and martial law dampening', () => {
  it('reduces gains by 30% per garrison level', () => {
    expect(getInsurrectionDelta(colony({ contentment: 5, garrison: 1 }), NONE)).toBe(
      Math.round(INSURRECTION_RIOTS_GAIN * 0.7)
    )
    expect(getInsurrectionDelta(colony({ contentment: 5, garrison: 2 }), NONE)).toBe(
      Math.round(INSURRECTION_RIOTS_GAIN * 0.4)
    )
    expect(getInsurrectionDelta(colony({ contentment: 5, garrison: 3 }), NONE)).toBe(
      Math.round(INSURRECTION_RIOTS_GAIN * 0.1)
    )
  })

  it('halves gains under Martial Law and stacks with garrisons', () => {
    expect(getInsurrectionDelta(colony({ contentment: 5 }), MARTIAL)).toBe(INSURRECTION_RIOTS_GAIN / 2)
    expect(getInsurrectionDelta(colony({ contentment: 20 }), MARTIAL)).toBe(INSURRECTION_UNREST_GAIN / 2)
    expect(getInsurrectionDelta(colony({ contentment: 5, garrison: 1 }), MARTIAL)).toBe(
      Math.round(INSURRECTION_RIOTS_GAIN * 0.7 * 0.5)
    )
  })

  it('does not change decay', () => {
    expect(getInsurrectionDelta(colony({ contentment: 60, garrison: 3 }), MARTIAL)).toBe(
      -INSURRECTION_DECAY
    )
  })

  it('prices garrison levels with scaling cost and caps at max', () => {
    expect(getGarrisonRaiseCost(0)).toBe(GARRISON_BASE_CREDIT_COST)
    expect(getGarrisonRaiseCost(1)).toBe(GARRISON_BASE_CREDIT_COST * 2)
    expect(getGarrisonRaiseCost(2)).toBe(GARRISON_BASE_CREDIT_COST * 3)
    expect(getGarrisonRaiseCost(GARRISON_MAX_LEVEL)).toBeNull()
  })

  it('clamps garrison levels', () => {
    expect(resolvePlanetGarrison(colony({ garrison: 9 }))).toBe(GARRISON_MAX_LEVEL)
    expect(resolvePlanetGarrison(colony({ garrison: -2 }))).toBe(0)
    expect(resolvePlanetGarrison(colony({}))).toBe(0)
  })
})

describe('revolt and warnings', () => {
  it('revolts when the meter reaches 100', () => {
    const result = tickPlanetInsurrection(colony({ contentment: 5, insurrection: 95 }), NONE)
    expect(result.revolted).toBe(true)
    expect(result.insurrection).toBe(100)
  })

  it('caps the homeworld at 99 and never revolts', () => {
    const home = makePlanet({
      id: HOMEWORLD_PLANET_ID,
      owner: 'player',
      contentment: 2,
      insurrection: 95,
    })
    const result = tickPlanetInsurrection(home, NONE)
    expect(result.revolted).toBe(false)
    expect(result.insurrection).toBe(HOMEWORLD_INSURRECTION_CAP)
    const again = tickPlanetInsurrection({ ...home, insurrection: result.insurrection }, NONE)
    expect(again.revolted).toBe(false)
    expect(again.insurrection).toBe(HOMEWORLD_INSURRECTION_CAP)
  })

  it('warns when first crossing 50 and 80', () => {
    expect(tickPlanetInsurrection(colony({ contentment: 5, insurrection: 45 }), NONE).alert).toBe(
      'warning'
    )
    expect(tickPlanetInsurrection(colony({ contentment: 5, insurrection: 70 }), NONE).alert).toBe(
      'danger'
    )
    expect(tickPlanetInsurrection(colony({ contentment: 5, insurrection: 55 }), NONE).alert).toBeNull()
    expect(tickPlanetInsurrection(colony({ contentment: 5, insurrection: 85 }), NONE).alert).toBeNull()
  })

  it('turns a revolted world neutral and resets its garrison', () => {
    const rebel = revoltPlanet(
      colony({ contentment: 3, insurrection: 100, garrison: 2, occupationUnrest: 2 })
    )
    expect(rebel.owner).toBe('enemy')
    expect(rebel.enemyFaction).toBeUndefined()
    expect(rebel.garrison).toBeUndefined()
    expect(resolvePlanetGarrison(rebel)).toBe(0)
    expect(rebel.insurrection).toBeUndefined()
    expect(rebel.occupationUnrest).toBeUndefined()
  })
})

describe('garrison upkeep in the economy ledger', () => {
  it('charges credit upkeep per garrison level as consumption', () => {
    const base = playerPlanetWithBuildings([{ type: 'extractionHub', level: 1 }])
    const garrisoned = { ...base, garrison: 2 }
    expect(garrisonUpkeepCredits(garrisoned)).toBe(2 * GARRISON_UPKEEP_CREDITS_PER_LEVEL)
    expect(computePlanetConsumption(garrisoned).credits - computePlanetConsumption(base).credits).toBe(
      2 * GARRISON_UPKEEP_CREDITS_PER_LEVEL
    )
  })

  it('keeps the ledger and cycle deltas in agreement', () => {
    const mods = getTechModifiers([])
    const planets = [
      playerPlanetWithBuildings([{ type: 'commandCenter', level: 1 }], { garrison: 3 }),
      makeEnemySibling('rival'),
    ]
    const ledger = buildEconomyLedger(planets, mods)
    const cycle = calculateResourceCycleDeltas(planets, mods)
    expect(ledger.totals.consumption.credits).toBeCloseTo(cycle.consumption.credits)
    expect(ledger.totals.net.credits).toBeCloseTo(cycle.net.credits)
    expect(ledger.rows[0].consumption.credits).toBe(3 * GARRISON_UPKEEP_CREDITS_PER_LEVEL)
  })

  it('adds no upkeep for ungarrisoned worlds', () => {
    const base = playerPlanetWithBuildings([{ type: 'commandCenter', level: 1 }])
    expect(computePlanetConsumption(base).credits).toBe(
      computePlanetConsumption({ ...base, garrison: 0 }).credits
    )
  })
})

describe('insurrection save migration', () => {
  it('fills old player planets with zero insurrection and garrison', () => {
    const [migrated] = migratePlanetsInsurrection([colony({ contentment: 60 })])
    expect(migrated.insurrection).toBe(0)
    expect(migrated.garrison).toBe(0)
  })

  it('normalizes invalid values and strips the fields from rival worlds', () => {
    const [player, rival] = migratePlanetsInsurrection([
      colony({ insurrection: 250, garrison: 7.5 }),
      { ...makeEnemySibling('rival'), insurrection: 40, garrison: 2 },
    ])
    expect(player.insurrection).toBe(100)
    expect(player.garrison).toBe(GARRISON_MAX_LEVEL)
    expect(rival.insurrection).toBeUndefined()
    expect(rival.garrison).toBeUndefined()
  })
})
