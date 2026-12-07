import { describe, expect, it } from 'vitest'
import { getTechModifiers } from './research'
import { makePlanet, playerPlanetWithBuildings } from './testFixtures'
import { buildLateGameBenchmarkState } from './lateGameBenchmark'
import {
  breakdownCycleMatchesSimulation,
  breakdownTargetMatchesSimulation,
  buildPlanetContentmentBreakdown,
  formatContentmentBreakdownAmount,
  getContentmentThresholdNote,
} from './planetContentmentBreakdown'
import {
  getContentmentTarget,
  resolvePlanetContentment,
  tickPlanetContentment,
  type ContentmentTickContext,
} from './contentment'
import { WAR_WEARINESS_CONTENTMENT_THRESHOLD } from './warWeariness'
import { buildContentmentEnemyContext } from './contentment'

const NO_MODS = getTechModifiers([])

describe('formatContentmentBreakdownAmount', () => {
  it('shows em dash for zero', () => {
    expect(formatContentmentBreakdownAmount(0)).toBe('—')
  })

  it('formats signed integers', () => {
    expect(formatContentmentBreakdownAmount(3)).toBe('+3')
    expect(formatContentmentBreakdownAmount(-2)).toBe('-2')
  })
})

describe('buildPlanetContentmentBreakdown', () => {
  const stableCtx = {
    planets: [makePlanet({ id: 'home', owner: 'player', population: 500, maxPopulation: 5000 })],
    empireNetFood: 3,
    empireNetCredits: 2,
    mods: NO_MODS,
    ...buildContentmentEnemyContext([makePlanet({ id: 'home', owner: 'player' })]),
  }

  const variedFixtures: Array<{
    planet: ReturnType<typeof playerPlanetWithBuildings>
    ctx: ContentmentTickContext
  }> = [
    {
      planet: playerPlanetWithBuildings([], {
        id: 'strained',
        contentment: 22,
        population: 4800,
        maxPopulation: 5000,
        occupationUnrest: 2,
      }),
      ctx: {
        ...stableCtx,
        empireNetFood: -4,
        empireNetCredits: -2,
        planets: [
          makePlanet({ id: 'strained', owner: 'player', population: 4800, maxPopulation: 5000, systemId: 'sol' }),
          makePlanet({ id: 'rival', owner: 'enemy', systemId: 'sol' }),
        ],
        ...buildContentmentEnemyContext([
          makePlanet({ id: 'strained', owner: 'player', systemId: 'sol' }),
          makePlanet({ id: 'rival', owner: 'enemy', systemId: 'sol' }),
        ]),
        imperialEdict: 'war-economy' as const,
        titheRate: 'heavy' as const,
      },
    },
    {
      planet: playerPlanetWithBuildings([], { id: 'weary', contentment: 55 }),
      ctx: {
        ...stableCtx,
        warWeariness: WAR_WEARINESS_CONTENTMENT_THRESHOLD + 20,
        empireAtWar: true,
        enemiesInSystemBySystemId: new Map(),
      },
    },
    {
      planet: playerPlanetWithBuildings([], { id: 'martial', contentment: 18 }),
      ctx: {
        ...stableCtx,
        empireNetFood: -10,
        empireNetCredits: -8,
        imperialEdict: 'martial-law' as const,
        planets: [makePlanet({ id: 'martial', owner: 'player' })],
        empireAtWar: false,
        enemiesInSystemBySystemId: new Map(),
      },
    },
  ]

  it('matches simulation target and cycle for varied fixtures', () => {
    for (const { planet, ctx } of variedFixtures) {
      const breakdown = buildPlanetContentmentBreakdown({ planet, ctx })
      expect(breakdown).not.toBeNull()
      expect(breakdownTargetMatchesSimulation(breakdown!, planet, ctx)).toBe(true)
      expect(breakdownCycleMatchesSimulation(breakdown!, planet, ctx)).toBe(true)
      expect(breakdown!.target).toBe(getContentmentTarget(planet, ctx))
      const patch = tickPlanetContentment(planet, ctx)
      const delta =
        patch.contentment != null ? patch.contentment - resolvePlanetContentment(planet) : 0
      expect(breakdown!.cycleChange).toBe(delta)
    }
  })

  it('keeps a stable ordered factor list', () => {
    const { planet, ctx } = variedFixtures[0]
    const first = buildPlanetContentmentBreakdown({ planet, ctx })!
    const second = buildPlanetContentmentBreakdown({ planet, ctx })!
    expect(first.targetFactors.map((f) => f.id)).toEqual(second.targetFactors.map((f) => f.id))
    expect(first.targetFactors.map((f) => f.label)).toEqual(second.targetFactors.map((f) => f.label))
  })

  it('matches late-game benchmark player worlds including war weariness', () => {
    const state = buildLateGameBenchmarkState()
    const mods = getTechModifiers(state.research.researched)
    const enemyCtx = buildContentmentEnemyContext(state.planets)
    const ctx = {
      planets: state.planets,
      empireNetFood: 2,
      empireNetCredits: 1,
      mods,
      titheRate: state.titheRate,
      imperialEdict: state.imperialEdict,
      warWeariness: state.warWeariness,
      treasuryDefaultContentmentCycles: state.treasuryDefaultContentmentCycles,
      ...enemyCtx,
    }
    for (const planet of state.planets.filter((p) => p.owner === 'player')) {
      const breakdown = buildPlanetContentmentBreakdown({ planet, ctx })
      expect(breakdown).not.toBeNull()
      expect(breakdownTargetMatchesSimulation(breakdown!, planet, ctx)).toBe(true)
      expect(breakdownCycleMatchesSimulation(breakdown!, planet, ctx)).toBe(true)
    }
  })

  it('returns null for non-player worlds', () => {
    const enemy = makePlanet({ id: 'e', owner: 'enemy' })
    expect(buildPlanetContentmentBreakdown({ planet: enemy, ctx: stableCtx })).toBeNull()
  })
})

describe('getContentmentThresholdNote', () => {
  it('warns near unrest and riots thresholds', () => {
    expect(getContentmentThresholdNote(8)).toMatch(/Riots/)
    expect(getContentmentThresholdNote(12)).toMatch(/Below 10/)
    expect(getContentmentThresholdNote(25)).toMatch(/Unrest/)
    expect(getContentmentThresholdNote(33)).toMatch(/Below 30/)
    expect(getContentmentThresholdNote(70)).toBeNull()
  })
})