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
import { HOMEWORLD_INSURRECTION_CAP, isHomeworld, resolvePlanetInsurrection } from './insurrection'
import { TITHE_ORDER, type TitheRate } from './tithe'
import { createInitialState } from './initialState'
import { getTechModifiers } from './research'
import { FOUNDING_SYSTEM_ID } from './starSystems'
import {
  TRADE_PRICE_INDEX_MAX,
  TRADE_PRICE_INDEX_MIN,
  TRADABLE_RESOURCES,
} from './tradeExchange'
import {
  makeEnemySibling,
  makeFleet,
  makePlanet,
  makeResources,
  playerPlanetWithBuildings,
} from './testFixtures'
import type { GameState, ProductionRates, Resources } from './types'
import { loanDefaultMessage } from './treasuryLoans'
import { clampWarWeariness, resolveWarWearinessQuietCycles } from './warWeariness'
import { useBattleStore } from '../store/battleStore'
import { useGameStore } from '../store/gameStore'

const SIM_CYCLES = 220
const SYSTEMS_SIM_CYCLES = 320

const RICH_STOCK: Resources = makeResources({
  minerals: 50_000,
  energy: 50_000,
  food: 50_000,
  credits: 50_000,
})

function stressPlanets() {
  const baseBuildings = [
    { type: 'extractionHub' as const, level: 2 },
    { type: 'solarArray' as const, level: 1 },
    { type: 'hydroponics' as const, level: 1 },
    { type: 'commandCenter' as const, level: 1 },
    { type: 'alloyFoundry' as const, level: 2 },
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
  for (const resource of LEDGER_RESOURCES) {
    expect(state.resources[resource], `stockpile ${resource}`).toBeGreaterThanOrEqual(0)
  }

  const cycle = calculateResourceCycleDeltas(
    state.planets,
    mods,
    titheRate,
    imperialEdict,
    state.resources,
    state.treasuryLoan
  )
  assertFiniteResourceRecord(cycle.production, 'production')
  assertFiniteResourceRecord(cycle.consumption, 'consumption')
  assertFiniteResourceRecord(cycle.net, 'net')

  const ledger = buildEconomyLedger(
    state.planets,
    mods,
    titheRate,
    imperialEdict,
    state.resources,
    state.treasuryLoan
  )
  for (const resource of LEDGER_RESOURCES) {
    expect(ledger.totals.finalOutput[resource]).toBe(cycle.production[resource])
    expect(ledger.totals.consumption[resource]).toBe(cycle.consumption[resource])
    expect(ledger.totals.net[resource]).toBe(cycle.net[resource])
  }
  expect(ledger.foundryInputRatio).toBeGreaterThanOrEqual(0)
  expect(ledger.foundryInputRatio).toBeLessThanOrEqual(1)
  expect(cycle.production.alloys).toBeGreaterThanOrEqual(0)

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
    warWeariness: state.warWeariness,
  }

  expect(clampWarWeariness(state.warWeariness ?? 0)).toBeGreaterThanOrEqual(0)
  expect(clampWarWeariness(state.warWeariness ?? 0)).toBeLessThanOrEqual(100)
  expect(resolveWarWearinessQuietCycles(state)).toBeGreaterThanOrEqual(0)

  for (const planet of state.planets) {
    if (planet.owner !== 'player') continue

    const contentment = resolvePlanetContentment(planet)
    expect(Number.isFinite(contentment)).toBe(true)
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
      expect(Number.isFinite(planet.occupationUnrest)).toBe(true)
    }
    if (planet.insurrection != null) {
      expect(Number.isFinite(planet.insurrection)).toBe(true)
    }
    if (planet.garrison != null) {
      expect(Number.isFinite(planet.garrison)).toBe(true)
    }
    expect(Number.isFinite(planet.population)).toBe(true)
    expect(Number.isFinite(planet.maxPopulation)).toBe(true)
    expect(Number.isFinite(planet.defenseRating)).toBe(true)

    const insurrection = resolvePlanetInsurrection(planet)
    expect(insurrection).toBeGreaterThanOrEqual(0)
    expect(insurrection).toBeLessThanOrEqual(100)
    if (isHomeworld(planet)) {
      expect(insurrection).toBeLessThanOrEqual(HOMEWORLD_INSURRECTION_CAP)
    }
  }

  expect(state.planets.find((p) => isHomeworld(p))?.owner).toBe('player')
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
      alloys: 0.64,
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
        expect(useGameStore.getState().resources.alloys).toBeGreaterThan(0)
      })
    }
  }
})

function foundryHeavyPlanets() {
  return [
    playerPlanetWithBuildings(
      [
        { type: 'alloyFoundry', level: 8 },
        { type: 'extractionHub', level: 3 },
        { type: 'solarArray', level: 3 },
        { type: 'hydroponics', level: 2 },
      ],
      {
        id: 'terra-prime',
        name: 'Helios Prime',
        worldDesignation: 'forge',
        greatWorkId: 'orbital-foundry',
      }
    ),
    playerPlanetWithBuildings(
      [
        { type: 'alloyFoundry', level: 5 },
        { type: 'extractionHub', level: 1 },
        { type: 'hydroponics', level: 2 },
      ],
      { id: 'anvil-reach', name: 'Anvil Reach', type: 'volcanic', contentment: 20 }
    ),
    makePlanet({
      id: 'occupied-forge',
      owner: 'player',
      name: 'Occupied Forge',
      occupationUnrest: 6,
      buildings: [
        { type: 'alloyFoundry', level: 3 },
        { type: 'solarArray', level: 2 },
      ],
      type: 'desert',
      systemId: FOUNDING_SYSTEM_ID,
    }),
    makeEnemySibling('rival-node', 'kryll', 22),
  ]
}

describe('economy long-run simulation with a foundry-heavy empire', () => {
  const shortageMessage = /Alloy foundries are short/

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

  for (const imperialEdict of EDICT_ORDER) {
    it(`survives chronic input shortages for ${SIM_CYCLES} cycles (${imperialEdict})`, () => {
      useGameStore.setState({
        ...simulationBaseState('standard', imperialEdict),
        planets: foundryHeavyPlanets(),
        resources: makeResources({ minerals: 120, energy: 90, food: 5_000, credits: 5_000 }),
        paused: false,
      })

      let shortageCycles = 0
      let shortageOnsets = 0
      for (let cycle = 0; cycle < SIM_CYCLES; cycle++) {
        const before = useGameStore.getState()
        const ledger = buildEconomyLedger(
          before.planets,
          getTechModifiers(before.research.researched),
          before.titheRate,
          before.imperialEdict,
          before.resources
        )
        if (ledger.foundryInputRatio < 1 && !before.foundryInputShortage) shortageOnsets++

        useGameStore.getState().advanceTick()
        const after = useGameStore.getState()
        assertEconomyInvariants(after)

        expect(after.resources.alloys).toBe(before.resources.alloys + ledger.totals.net.alloys)
        expect(after.foundryInputShortage).toBe(ledger.foundryInputRatio < 1)
        if (after.foundryInputShortage) shortageCycles++
      }

      const events = useGameStore.getState().events
      expect(shortageCycles).toBeGreaterThan(SIM_CYCLES / 2)
      expect(shortageOnsets).toBeGreaterThanOrEqual(1)
      expect(events.filter((e) => shortageMessage.test(e.message)).length).toBeLessThanOrEqual(
        shortageOnsets
      )
      expect(events.some((e) => shortageMessage.test(e.message))).toBe(true)
      expect(useGameStore.getState().resources.alloys).toBeGreaterThan(0)
    })
  }
})

function systemsStressPlanets() {
  return [
    playerPlanetWithBuildings(
      [
        { type: 'commandCenter', level: 2 },
        { type: 'extractionHub', level: 1 },
        { type: 'hydroponics', level: 1 },
      ],
      { id: 'terra-prime', name: 'Helios Prime', contentment: 62 }
    ),
    playerPlanetWithBuildings(
      [
        { type: 'alloyFoundry', level: 7 },
        { type: 'extractionHub', level: 1 },
      ],
      { id: 'forge-starved', name: 'Starved Forge', worldDesignation: 'forge', type: 'volcanic' }
    ),
    playerPlanetWithBuildings([], {
      id: 'riot-colony',
      name: 'Dim Reach',
      contentment: 2,
      insurrection: 92,
      type: 'desert',
    }),
    playerPlanetWithBuildings([{ type: 'shieldGenerator', level: 1 }], {
      id: 'loyal-bastion',
      name: 'Ash Bastion',
      contentment: 4,
      insurrection: 35,
      garrison: 3,
      type: 'volcanic',
    }),
    makeEnemySibling('rival-node', 'kryll', 22),
  ]
}

function systemsIntegrationBaseState(): GameState {
  return {
    ...simulationBaseState('standard', 'none'),
    planets: systemsStressPlanets(),
    fleet: makeFleet({ scout: 2, destroyer: 1, battleship: 1 }),
    resources: makeResources({ minerals: 60, energy: 40, food: 8_000, credits: 300, alloys: 12 }),
    treasuryLoan: null,
    treasuryLoanLockoutCycles: 0,
    treasuryDefaultContentmentCycles: 0,
    foundryInputShortage: false,
    fleetAlloyPlating: true,
  }
}

describe('economy long-run simulation — alloys, insurrection, garrisons, and treasury loans', () => {
  const shortageMessage = /Alloy foundries are short/
  const revoltMessage = /Revolt! Dim Reach/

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

  it(`exercises new systems for ${SYSTEMS_SIM_CYCLES} deterministic cycles`, () => {
    useGameStore.setState({ ...systemsIntegrationBaseState(), paused: false })

    const defaultText = loanDefaultMessage()

    let sawFoundryShortage = false
    let sawRevolt = false
    let sawLoanRepaid = false
    let sawLoanDefault = false
    let defaultPhase = false

    for (let cycle = 0; cycle < SYSTEMS_SIM_CYCLES; cycle++) {
      const store = useGameStore.getState()

      if (cycle === 2) {
        store.takeTreasuryLoan(200)
      }

      if (cycle === 12) {
        const loan = useGameStore.getState().treasuryLoan
        if (loan) {
          useGameStore.setState({
            resources: makeResources({
              ...useGameStore.getState().resources,
              credits: loan.remainingBalance + 80,
            }),
          })
          useGameStore.getState().repayTreasuryLoanEarly()
        }
      }

      if (cycle === 14) {
        useGameStore.getState().takeTreasuryLoan(200)
        defaultPhase = true
        const brokePlanets = useGameStore.getState().planets.map((planet) => ({
          ...planet,
          buildings: planet.buildings.filter((b) => b.type !== 'commandCenter'),
        }))
        useGameStore.setState({
          planets: brokePlanets,
          resources: makeResources({ ...useGameStore.getState().resources, credits: 0 }),
        })
      }

      if (defaultPhase) {
        const s = useGameStore.getState()
        useGameStore.setState({
          resources: makeResources({ ...s.resources, credits: 0 }),
        })
      }

      useGameStore.getState().advanceTick()
      const after = useGameStore.getState()
      assertEconomyInvariants(after)

      if (after.foundryInputShortage) sawFoundryShortage = true

      const riot = after.planets.find((p) => p.id === 'riot-colony')
      if (riot?.owner === 'enemy') sawRevolt = true

      const loyal = after.planets.find((p) => p.id === 'loyal-bastion')
      expect(loyal?.owner).toBe('player')

      if (after.events.some((e) => /Treasury loan settled early/.test(e.message))) {
        sawLoanRepaid = true
      }
      if (after.events.some((e) => e.message === defaultText)) sawLoanDefault = true
    }

    expect(sawFoundryShortage).toBe(true)
    expect(sawRevolt).toBe(true)
    expect(sawLoanRepaid).toBe(true)
    expect(sawLoanDefault).toBe(true)
    expect(useGameStore.getState().events.some((e) => shortageMessage.test(e.message))).toBe(true)
    expect(useGameStore.getState().events.some((e) => revoltMessage.test(e.message))).toBe(true)
    expect(useGameStore.getState().planets.find((p) => isHomeworld(p))?.owner).toBe('player')
    expect(useGameStore.getState().treasuryLoan).toBeNull()
  })
})
