import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BUILDING_INFO } from './constants'
import {
  CONTENTMENT_RIOTS_PENALTY_MULT,
  CONTENTMENT_RIOTS_THRESHOLD,
} from './contentment'
import { OCCUPATION_PRODUCTION_MULT } from './conquestReprisal'
import {
  LEDGER_RESOURCES,
  buildEconomyLedger,
  computeFoundryInputRatio,
} from './economyLedger'
import { EDICT_ORDER, edictEmpireResourceMult, type ImperialEdict } from './edicts'
import { calculateResourceCycleDeltas, getBuildingCost } from './engine'
import { GREAT_WORK_PRODUCTION_MULT, greatWorkResourceMult } from './greatWorks'
import { createInitialState } from './initialState'
import { getTechModifiers } from './research'
import { playerPlanetWithBuildings } from './testFixtures'
import { TITHE_ORDER } from './tithe'
import type { Building, Planet, Resources } from './types'
import { DESIGNATION_RETOOLING_OUTPUT_MULT, designationResourceMult } from './worldDesignation'
import { useBattleStore } from '../store/battleStore'
import { useGameStore } from '../store/gameStore'

const NO_TECH = getTechModifiers([])

function foundryWorld(level: number, extra?: Partial<Planet>, others: Building[] = []): Planet {
  return playerPlanetWithBuildings([{ type: 'alloyFoundry', level }, ...others], extra)
}

function stock(partial: Partial<Resources>): Resources {
  return { minerals: 0, energy: 0, food: 0, credits: 0, alloys: 0, ...partial }
}

function expectLedgerEqualsCycle(planets: Planet[], stockpile?: Resources, edict: ImperialEdict = 'none') {
  const ledger = buildEconomyLedger(planets, NO_TECH, 'standard', edict, stockpile)
  const cycle = calculateResourceCycleDeltas(planets, NO_TECH, 'standard', edict, stockpile)
  for (const resource of LEDGER_RESOURCES) {
    expect(ledger.totals.finalOutput[resource]).toBe(cycle.production[resource])
    expect(ledger.totals.consumption[resource]).toBe(cycle.consumption[resource])
    expect(ledger.totals.net[resource]).toBe(cycle.net[resource])
  }
  return { ledger, cycle }
}

describe('alloy foundry definition', () => {
  it('turns 4 minerals and 3 energy into 2 alloys per level', () => {
    const info = BUILDING_INFO.alloyFoundry
    expect(info.produces).toEqual({ alloys: 2 })
    expect(info.consumes).toEqual({ minerals: 4, energy: 3 })
    expect(info.inputLimited).toBe(true)
    expect(info.baseCost).toEqual({ minerals: 120, energy: 60, food: 0, credits: 30, alloys: 0 })
  })

  it('scales its upgrade cost by level like other buildings', () => {
    const tier1 = getBuildingCost('alloyFoundry', 0)
    const tier2 = getBuildingCost('alloyFoundry', 1)
    expect(tier1).toEqual(BUILDING_INFO.alloyFoundry.baseCost)
    expect(tier2.minerals).toBe(Math.floor(120 * 1.7))
    expect(tier2.alloys).toBe(0)
  })

  it('is the only building with alloy output or input limits', () => {
    for (const [type, info] of Object.entries(BUILDING_INFO)) {
      if (type === 'alloyFoundry') continue
      expect(info.produces?.alloys).toBeUndefined()
      expect(info.inputLimited).toBeUndefined()
    }
  })
})

describe('alloy foundry production and consumption', () => {
  it('produces and consumes per level when inputs are covered', () => {
    for (const level of [1, 3, 8]) {
      const { production, consumption } = calculateResourceCycleDeltas([foundryWorld(level)])
      expect(production.alloys).toBe(2 * level)
      expect(consumption.minerals).toBe(4 * level)
      expect(consumption.energy).toBe(3 * level)
    }
  })

  it('ignores planet-type mineral and energy bonuses', () => {
    const volcanic = foundryWorld(2, { type: 'volcanic' })
    const asteroid = foundryWorld(2, { type: 'asteroid' })
    expect(calculateResourceCycleDeltas([volcanic]).production.alloys).toBe(4)
    expect(calculateResourceCycleDeltas([asteroid]).production.alloys).toBe(4)
  })

  it('leaves the other lanes of existing buildings unchanged', () => {
    const mixed: Building[] = [
      { type: 'extractionHub', level: 2 },
      { type: 'solarArray', level: 1 },
    ]
    const without = calculateResourceCycleDeltas([playerPlanetWithBuildings(mixed)])
    const withFoundry = calculateResourceCycleDeltas([foundryWorld(1, undefined, mixed)])
    expect(withFoundry.production.minerals).toBe(without.production.minerals)
    expect(withFoundry.production.energy).toBe(without.production.energy)
    expect(withFoundry.consumption.minerals).toBe(without.consumption.minerals + 4)
    expect(withFoundry.consumption.energy).toBe(without.consumption.energy + 3)
    expect(without.production.alloys).toBe(0)
  })
})

describe('alloy multipliers', () => {
  const base = calculateResourceCycleDeltas([foundryWorld(2)]).production.alloys

  it('Forge World boosts alloys like minerals (x1.25)', () => {
    const forge = foundryWorld(2, { worldDesignation: 'forge' })
    expect(designationResourceMult(forge, 'alloys')).toBe(1.25)
    expect(designationResourceMult(forge, 'minerals')).toBe(1.25)
    expect(calculateResourceCycleDeltas([forge]).production.alloys).toBeCloseTo(base * 1.25)
    for (const id of ['agri', 'hive', 'trade', 'unassigned'] as const) {
      const world = foundryWorld(2, { worldDesignation: id })
      expect(designationResourceMult(world, 'alloys')).toBe(1)
    }
  })

  it('a completed Orbital Foundry boosts alloys x1.15', () => {
    const done = foundryWorld(2, { greatWorkId: 'orbital-foundry' })
    const building = foundryWorld(2, { greatWorkId: 'orbital-foundry', greatWorkCyclesRemaining: 3 })
    expect(greatWorkResourceMult(done, 'alloys')).toBe(GREAT_WORK_PRODUCTION_MULT)
    expect(greatWorkResourceMult(done, 'minerals')).toBe(GREAT_WORK_PRODUCTION_MULT)
    expect(calculateResourceCycleDeltas([done]).production.alloys).toBeCloseTo(base * 1.15)
    expect(calculateResourceCycleDeltas([building]).production.alloys).toBe(base)
    const voidExchange = foundryWorld(2, { greatWorkId: 'void-exchange' })
    expect(greatWorkResourceMult(voidExchange, 'alloys')).toBe(1)
  })

  it('stacks designation and great work on the same world', () => {
    const both = foundryWorld(2, { worldDesignation: 'forge', greatWorkId: 'orbital-foundry' })
    expect(calculateResourceCycleDeltas([both]).production.alloys).toBeCloseTo(base * 1.25 * 1.15)
  })

  it('applies contentment, occupation and retooling like other output', () => {
    const riots = foundryWorld(2, { contentment: CONTENTMENT_RIOTS_THRESHOLD - 1 })
    const occupied = foundryWorld(2, { occupationUnrest: 3 })
    const retooling = foundryWorld(2, { worldDesignation: 'hive', designationRetooling: 2 })
    expect(calculateResourceCycleDeltas([riots]).production.alloys).toBeCloseTo(
      base * CONTENTMENT_RIOTS_PENALTY_MULT
    )
    expect(calculateResourceCycleDeltas([occupied]).production.alloys).toBeCloseTo(
      base * OCCUPATION_PRODUCTION_MULT
    )
    expect(calculateResourceCycleDeltas([retooling]).production.alloys).toBeCloseTo(
      base * DESIGNATION_RETOOLING_OUTPUT_MULT
    )
  })

  it('War Economy boosts alloys x1.10 empire-wide; other edicts leave alloys alone', () => {
    expect(edictEmpireResourceMult('war-economy', 'alloys')).toBe(1.1)
    expect(edictEmpireResourceMult('war-economy', 'minerals')).toBe(1.1)
    for (const edict of EDICT_ORDER) {
      const alloys = calculateResourceCycleDeltas([foundryWorld(2)], NO_TECH, 'standard', edict)
        .production.alloys
      expect(alloys).toBeCloseTo(edict === 'war-economy' ? base * 1.1 : base)
    }
  })

  it('is untouched by tithe and economy research', () => {
    const mods = getTechModifiers(['deepStrata', 'luminFocusing', 'mercantileCharter'])
    for (const tithe of TITHE_ORDER) {
      expect(calculateResourceCycleDeltas([foundryWorld(2)], mods, tithe).production.alloys).toBe(base)
    }
  })
})

describe('foundry input shortage', () => {
  it('runs at full rate without a stockpile or when the stockpile covers inputs', () => {
    const world = foundryWorld(5)
    expect(computeFoundryInputRatio([world])).toBe(1)
    expect(computeFoundryInputRatio([world], NO_TECH, 'standard', 'none', stock({ minerals: 20, energy: 15 }))).toBe(1)
  })

  it('is neutral for empires without foundries even on an empty stockpile', () => {
    const plain = playerPlanetWithBuildings([{ type: 'extractionHub', level: 1 }])
    expect(computeFoundryInputRatio([plain], NO_TECH, 'standard', 'none', stock({}))).toBe(1)
    const empty = stock({})
    expect(calculateResourceCycleDeltas([plain], NO_TECH, 'standard', 'none', empty)).toEqual(
      calculateResourceCycleDeltas([plain])
    )
  })

  it('scales output and inputs by the scarcest input', () => {
    const world = foundryWorld(5)
    const mineralShort = stock({ minerals: 10, energy: 100 })
    expect(computeFoundryInputRatio([world], NO_TECH, 'standard', 'none', mineralShort)).toBe(0.5)
    const { cycle } = expectLedgerEqualsCycle([world], mineralShort)
    expect(cycle.production.alloys).toBe(5)
    expect(cycle.consumption.minerals).toBe(10)
    expect(cycle.consumption.energy).toBe(7.5)
    expect(mineralShort.minerals + cycle.net.minerals).toBe(0)

    const energyShort = stock({ minerals: 1000, energy: 3 })
    expect(computeFoundryInputRatio([world], NO_TECH, 'standard', 'none', energyShort)).toBe(0.2)
    expect(calculateResourceCycleDeltas([world], NO_TECH, 'standard', 'none', energyShort).production.alloys).toBe(2)
  })

  it('counts this cycle’s other production and upkeep before feeding foundries', () => {
    const world = foundryWorld(2, undefined, [
      { type: 'extractionHub', level: 2 },
      { type: 'solarArray', level: 1 },
    ])
    const empty = stock({})
    const ratio = computeFoundryInputRatio([world], NO_TECH, 'standard', 'none', empty)
    expect(ratio).toBeCloseTo(1 / 3)
    const { cycle } = expectLedgerEqualsCycle([world], empty)
    expect(cycle.production.alloys).toBeCloseTo(4 / 3)
    expect(empty.minerals + cycle.net.minerals).toBeGreaterThanOrEqual(-1e-9)
    expect(empty.energy + cycle.net.energy).toBeGreaterThanOrEqual(-1e-9)
  })

  it('shuts foundries down when other upkeep already exhausts the inputs', () => {
    const world = foundryWorld(3, undefined, [{ type: 'shieldGenerator', level: 2 }])
    const ratio = computeFoundryInputRatio([world], NO_TECH, 'standard', 'none', stock({ minerals: 50, energy: 1 }))
    expect(ratio).toBe(0)
    const { cycle } = expectLedgerEqualsCycle([world], stock({ minerals: 50, energy: 1 }))
    expect(cycle.production.alloys).toBe(0)
    expect(cycle.consumption.minerals).toBe(0)
    expect(cycle.consumption.energy).toBe(4)
  })

  it('shares one empire-wide ratio across every foundry world', () => {
    const a = foundryWorld(2, { id: 'a' })
    const b = foundryWorld(6, { id: 'b', worldDesignation: 'forge' })
    const short = stock({ minerals: 16, energy: 1000 })
    const { ledger } = expectLedgerEqualsCycle([a, b], short)
    expect(ledger.foundryInputRatio).toBe(0.5)
    const rowA = ledger.rows.find((r) => r.planetId === 'a')
    const rowB = ledger.rows.find((r) => r.planetId === 'b')
    expect(rowA?.consumption.minerals).toBe(4)
    expect(rowB?.consumption.minerals).toBe(12)
    expect(rowA?.finalOutput.alloys).toBe(2)
    expect(rowB?.finalOutput.alloys).toBeCloseTo(6 * 1.25)
  })

  it('keeps ledger totals exactly equal to cycle deltas across edicts and shortages', () => {
    const worlds = [
      foundryWorld(4, { id: 'forge', worldDesignation: 'forge', greatWorkId: 'orbital-foundry' }, [
        { type: 'extractionHub', level: 3 },
        { type: 'solarArray', level: 2 },
      ]),
      foundryWorld(2, { id: 'riot', contentment: 5, occupationUnrest: 2 }, [
        { type: 'commandCenter', level: 1 },
      ]),
    ]
    for (const edict of EDICT_ORDER) {
      for (const stockpile of [undefined, stock({}), stock({ minerals: 7, energy: 30 }), stock({ minerals: 9999, energy: 9999 })]) {
        expectLedgerEqualsCycle(worlds, stockpile, edict)
      }
    }
  })
})

describe('foundry shortage in the mandate clock', () => {
  const shortageMessage = /Alloy foundries are short/

  function foundryState(resources: Resources) {
    const initial = createInitialState()
    return {
      ...initial,
      paused: false,
      tutorial: { completed: true, stepIndex: 0 },
      planets: [
        foundryWorld(6, { id: 'home', name: 'Anvil Home' }, [
          { type: 'extractionHub', level: 1 },
          { type: 'solarArray', level: 2 },
          { type: 'hydroponics', level: 2 },
        ]),
      ],
      resources,
      events: [],
      tickCount: 0,
    }
  }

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

  it('logs one warning when a shortage starts, not every cycle', () => {
    useGameStore.setState(foundryState(stock({ minerals: 30, energy: 30, food: 100, credits: 100 })))
    for (let i = 0; i < 12; i++) useGameStore.getState().advanceTick()
    const state = useGameStore.getState()
    expect(state.foundryInputShortage).toBe(true)
    expect(state.events.filter((e) => shortageMessage.test(e.message))).toHaveLength(1)
    expect(state.events.find((e) => shortageMessage.test(e.message))?.type).toBe('warning')
  })

  it('warns again only after the shortage clears and returns', () => {
    useGameStore.setState(foundryState(stock({ minerals: 0, energy: 0, food: 100, credits: 100 })))
    useGameStore.getState().advanceTick()
    expect(useGameStore.getState().foundryInputShortage).toBe(true)

    useGameStore.setState({ resources: stock({ minerals: 5000, energy: 5000, food: 100, credits: 100 }) })
    useGameStore.getState().advanceTick()
    expect(useGameStore.getState().foundryInputShortage).toBe(false)

    useGameStore.setState({ resources: stock({ food: 100, credits: 100 }) })
    useGameStore.getState().advanceTick()
    useGameStore.getState().advanceTick()
    const warnings = useGameStore.getState().events.filter((e) => shortageMessage.test(e.message))
    expect(warnings).toHaveLength(2)
  })

  it('never drives stockpiles negative and banks alloys at the ledger rate', () => {
    useGameStore.setState(foundryState(stock({ minerals: 40, energy: 10, food: 100, credits: 100 })))
    for (let i = 0; i < 30; i++) {
      const before = useGameStore.getState()
      const mods = getTechModifiers(before.research.researched)
      const ledger = buildEconomyLedger(
        before.planets,
        mods,
        before.titheRate,
        before.imperialEdict,
        before.resources
      )
      useGameStore.getState().advanceTick()
      const after = useGameStore.getState().resources
      expect(after.alloys).toBe(before.resources.alloys + ledger.totals.net.alloys)
      for (const value of Object.values(after)) expect(value).toBeGreaterThanOrEqual(0)
    }
    expect(useGameStore.getState().resources.alloys).toBeGreaterThan(0)
  })
})
