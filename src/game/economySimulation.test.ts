import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getContentmentTarget, resolvePlanetContentment } from './contentment'
import {
  LEDGER_RESOURCES,
  buildEconomyLedger,
} from './economyLedger'
import {
  DEFAULT_IMPERIAL_EDICT,
  EDICT_ORDER,
  MARTIAL_LAW_CONTENTMENT_FLOOR,
  breadAndCircusesAffordable,
  type ImperialEdict,
} from './edicts'
import { calculateResourceCycleDeltas } from './engine'
import { TITHE_ORDER, type TitheRate } from './tithe'
import { createInitialState } from './initialState'
import { getTechModifiers } from './research'
import { FOUNDING_SYSTEM_ID } from './starSystems'
import {
  TRADE_PRICE_INDEX_MAX,
  TRADE_PRICE_INDEX_MIN,
  TRADABLE_RESOURCES,
} from './tradeExchange'
import { makeEnemySibling, makePlanet, playerPlanetWithBuildings } from './testFixtures'
import type { GameState, ProductionRates, Resources } from './types'
import { useBattleStore } from '../store/battleStore'
import { useGameStore } from '../store/gameStore'

const SIM_CYCLES = 220

const RICH_STOCK: Resources = {
  minerals: 50_000,
  energy: 50_000,
  food: 50_000,
  credits: 50_000,
}

function stressPlanets() {
  const baseBuildings = [
    { type: 'extractionHub' as const, level: 2 },
    { type: 'solarArray' as const, level: 1 },
    { type: 'hydroponics' as const, level: 1 },
    { type: 'commandCenter' as const, level: 1 },
  ]

  return [
    playerPlanetWithBuildings(baseBuildings, {
      id: 'terra-prime',
      name: 'Helios Prime',
      contentment: 68,
      worldDesignation: 'forge',
      greatWorkId: 'orbital-foundry',
    }),
    playerPlanetWithBuildings(
      [{ type: 'hydroponics', level: 2 }, { type: 'extractionHub', level: 1 }],
      {
        id: 'low-colony',
        name: 'Dim Reach',
        contentment: 8,
        worldDesignation: 'agri',
        type: 'desert',
        population: 2500,
      }
    ),
    playerPlanetWithBuildings([{ type: 'shipyard', level: 1 }], {
      id: 'hive-retool',
      name: 'Cinder Hive',
      worldDesignation: 'hive',
      designationRetooling: 2,
      type: 'barren',
    }),
    playerPlanetWithBuildings([{ type: 'commandCenter', level: 2 }], {
      id: 'trade-hall',
      name: 'Ledger Span',
      worldDesignation: 'trade',
      greatWorkId: 'void-exchange',
      greatWorkCyclesRemaining: 4,
    }),
    makePlanet({
      id: 'pacified-front',
      owner: 'player',
      name: 'Ash Bastion',
      contentment: 28,
      occupationUnrest: 4,
      buildings: [{ type: 'shieldGenerator', level: 1 }],
      type: 'volcanic',
      systemId: FOUNDING_SYSTEM_ID,
    }),
    makeEnemySibling('rival-node', 'kryll', 22),
  ]
}

function assertFiniteResourceRecord(record: Resources | ProductionRates, label: string) {
  for (const [key, value] of Object.entries(record)) {
    expect(Number.isFinite(value), `${label}.${key}`).toBe(true)
    expect(value).not.toBeNaN()
    expect(value).not.toBe(Infinity)
    expect(value).not.toBe(-Infinity)
  }
}

function assertEconomyInvariants(state: GameState) {
  const mods = getTechModifiers(state.research.researched)
  const titheRate = state.titheRate
  const imperialEdict = state.imperialEdict ?? DEFAULT_IMPERIAL_EDICT

  assertFiniteResourceRecord(state.resources, 'resources')

  const cycle = calculateResourceCycleDeltas(state.planets, mods, titheRate, imperialEdict)
  assertFiniteResourceRecord(cycle.production, 'production')
  assertFiniteResourceRecord(cycle.consumption, 'consumption')
  assertFiniteResourceRecord(cycle.net, 'net')

  const ledger = buildEconomyLedger(state.planets, mods, titheRate, imperialEdict)
  for (const resource of LEDGER_RESOURCES) {
    expect(ledger.totals.finalOutput[resource]).toBeCloseTo(cycle.production[resource])
    expect(ledger.totals.consumption[resource]).toBeCloseTo(cycle.consumption[resource])
    expect(ledger.totals.net[resource]).toBeCloseTo(cycle.net[resource])
  }

  for (const key of TRADABLE_RESOURCES) {
    const idx = state.tradePriceIndices[key]
    expect(idx).toBeGreaterThanOrEqual(TRADE_PRICE_INDEX_MIN)
    expect(idx).toBeLessThanOrEqual(TRADE_PRICE_INDEX_MAX)
    expect(Number.isFinite(idx)).toBe(true)
  }

  expect(state.edictCooldownCycles).toBeGreaterThanOrEqual(0)

  const breadAndCircusesActive =
    imperialEdict === 'bread-and-circuses' && breadAndCircusesAffordable(state.resources.credits)

  const contentmentCtx = {
    planets: state.planets,
    empireNetFood: cycle.net.food,
    empireNetCredits: cycle.net.credits,
    mods,
    titheRate,
    imperialEdict,
    breadAndCircusesActive,
  }

  for (const planet of state.planets) {
    if (planet.owner !== 'player') continue

    const contentment = resolvePlanetContentment(planet)
    expect(contentment).toBeGreaterThanOrEqual(0)
    expect(contentment).toBeLessThanOrEqual(100)

    if (imperialEdict === 'martial-law') {
      expect(getContentmentTarget(planet, contentmentCtx)).toBeGreaterThanOrEqual(
        MARTIAL_LAW_CONTENTMENT_FLOOR
      )
    }

    if (planet.designationRetooling != null) {
      expect(planet.designationRetooling).toBeGreaterThanOrEqual(0)
    }
    if (planet.greatWorkCyclesRemaining != null) {
      expect(planet.greatWorkCyclesRemaining).toBeGreaterThanOrEqual(0)
    }
    if (planet.occupationUnrest != null) {
      expect(planet.occupationUnrest).toBeGreaterThanOrEqual(0)
    }
  }
}

function simulationBaseState(titheRate: TitheRate, imperialEdict: ImperialEdict): GameState {
  const initial = createInitialState()
  return {
    ...initial,
    tutorial: { completed: true, stepIndex: 0 },
    gameOver: false,
    gameWon: false,
    planets: stressPlanets(),
    resources: { ...RICH_STOCK },
    tickCount: 0,
    titheRate,
    imperialEdict,
    edictCooldownCycles: 2,
    fleetBattleDoctrine: 'aggressive',
    tradePriceIndices: {
      minerals: 1.35,
      energy: 0.72,
      food: 1.88,
    },
    research: { researched: ['deepStrata'], current: null, progress: 0 },
    events: [],
  }
}

describe('economy long-run simulation', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    })
    useBattleStore.getState().endBattle()
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  for (const titheRate of TITHE_ORDER) {
    for (const imperialEdict of EDICT_ORDER) {
      it(`stays stable for ${SIM_CYCLES} cycles (${titheRate} tithe, ${imperialEdict})`, () => {
        useGameStore.setState({ ...simulationBaseState(titheRate, imperialEdict), paused: false })

        for (let cycle = 0; cycle < SIM_CYCLES; cycle++) {
          useGameStore.getState().advanceTick()
          assertEconomyInvariants(useGameStore.getState())
        }

        expect(useGameStore.getState().tickCount).toBe(SIM_CYCLES)
      })
    }
  }
})