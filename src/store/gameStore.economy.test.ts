import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { calculateResourceCycleDeltas, getShipCost } from '../game/engine'
import { TECHS, getTechModifiers } from '../game/research'
import {
  makeEnemySibling,
  makeFleet,
  makeMinimalGameState,
  makeResources,
  playerPlanetWithBuildings,
} from '../game/testFixtures'
import type { Resources } from '../game/types'
import { useBattleStore } from './battleStore'
import { useGameStore } from './gameStore'

function economyBaseState() {
  return makeMinimalGameState({
    planets: [
      playerPlanetWithBuildings(
        [
          { type: 'extractionHub', level: 1 },
          { type: 'solarArray', level: 1 },
          { type: 'shipyard', level: 1 },
          { type: 'commandCenter', level: 1 },
        ],
        { id: 'home', name: 'Test Home' }
      ),
    ],
    fleet: makeFleet(),
    tickCount: 0,
    research: { researched: [], current: null, progress: 0 },
  })
}

const RICH_STOCK: Resources = makeResources({
  minerals: 10_000,
  energy: 10_000,
  food: 10_000,
  credits: 10_000,
})

describe('gameStore ship commissioning', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    })
    useBattleStore.getState().endBattle()
    useGameStore.setState({ ...economyBaseState(), resources: { ...RICH_STOCK } })
  })

  it('warns when no void forge annexe exists', () => {
    useGameStore.setState({
      planets: [playerPlanetWithBuildings([{ type: 'solarArray', level: 1 }], { id: 'home' })],
    })
    useGameStore.getState().buildShip('scout')
    expect(useGameStore.getState().fleet.scout).toBe(0)
    expect(useGameStore.getState().events[0].message).toMatch(/Void Forge Annexe/)
  })

  it('deducts hull cost and adds the ship to the armada', () => {
    const cost = getShipCost('scout', getTechModifiers([]))
    const before = { ...useGameStore.getState().resources }
    useGameStore.setState({ paused: false })
    useGameStore.getState().buildShip('scout')
    const afterOrder = useGameStore.getState()
    expect(afterOrder.resources.minerals).toBe(before.minerals - cost.minerals)
    expect(afterOrder.resources.energy).toBe(before.energy - cost.energy)
    expect(afterOrder.resources.credits).toBe(before.credits - cost.credits)
    useGameStore.getState().advanceTick()
    expect(useGameStore.getState().fleet.scout).toBe(1)
  })

  it('aborts when stockpiles cannot cover the hull cost', () => {
    useGameStore.setState({
      resources: makeResources(),
    })
    useGameStore.getState().buildShip('destroyer')
    expect(useGameStore.getState().fleet.destroyer).toBe(0)
  })
})

describe('gameStore infrastructure upgrades', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    })
    useGameStore.setState({ ...economyBaseState(), resources: { ...RICH_STOCK } })
  })

  it('creates a new building tier and charges minerals', () => {
    useGameStore.setState({
      planets: [playerPlanetWithBuildings([], { id: 'home', name: 'Test Home' })],
    })
    const before = useGameStore.getState().resources.minerals
    useGameStore.getState().upgradeBuilding('home', 'hydroponics')
    const planet = useGameStore.getState().planets.find((p) => p.id === 'home')
    expect(planet?.buildings).toEqual([{ type: 'hydroponics', level: 1 }])
    expect(useGameStore.getState().resources.minerals).toBeLessThan(before)
  })

  it('does not upgrade rival-held worlds', () => {
    const rival = makeEnemySibling('rival-node')
    useGameStore.setState({ planets: [rival], resources: { ...RICH_STOCK } })
    useGameStore.getState().upgradeBuilding('rival-node', 'solarArray')
    expect(useGameStore.getState().planets[0].buildings).toEqual([])
  })

  it('skips upgrades when stockpiles are insufficient', () => {
    useGameStore.setState({
      planets: [playerPlanetWithBuildings([], { id: 'home' })],
      resources: makeResources(),
    })
    useGameStore.getState().upgradeBuilding('home', 'extractionHub')
    expect(useGameStore.getState().planets[0].buildings).toEqual([])
  })
})

describe('gameStore noospheric research', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    })
    useGameStore.setState(economyBaseState())
  })

  it('begins a valid inquiry and resets progress', () => {
    useGameStore.getState().startResearch('deepStrata')
    const research = useGameStore.getState().research
    expect(research.current).toBe('deepStrata')
    expect(research.progress).toBe(0)
    expect(useGameStore.getState().events[0].message).toMatch(/Deep Strata/)
  })

  it('ignores inquiries with unmet prerequisites', () => {
    useGameStore.getState().startResearch('modularForges')
    expect(useGameStore.getState().research.current).toBeNull()
  })
})

describe('gameStore advanceTick economy', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    })
    useBattleStore.getState().endBattle()
    useGameStore.setState(economyBaseState())
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('applies per-cycle net resource deltas', () => {
    const state = useGameStore.getState()
    const { net } = calculateResourceCycleDeltas(state.planets, getTechModifiers([]))
    const before = { ...state.resources }
    vi.spyOn(Math, 'random').mockReturnValue(1)
    useGameStore.getState().advanceTick()
    const after = useGameStore.getState().resources
    expect(after.minerals).toBeCloseTo(Math.max(0, before.minerals + net.minerals))
    expect(after.energy).toBeCloseTo(Math.max(0, before.energy + net.energy))
    expect(after.food).toBeCloseTo(Math.max(0, before.food + net.food))
    expect(after.credits).toBeCloseTo(Math.max(0, before.credits + net.credits))
    expect(useGameStore.getState().tickCount).toBe(1)
  })

  it('accumulates research progress each cycle', () => {
    useGameStore.setState({
      research: { researched: [], current: 'deepStrata', progress: 0 },
    })
    vi.spyOn(Math, 'random').mockReturnValue(1)
    useGameStore.getState().advanceTick()
    const expectedRate = 0.5 + 1 * 0.6
    expect(useGameStore.getState().research.progress).toBeCloseTo(expectedRate)
    expect(useGameStore.getState().research.researched).toEqual([])
  })

  it('completes the active inquiry when progress meets doctrine cost', () => {
    const tech = TECHS.deepStrata
    useGameStore.setState({
      research: { researched: [], current: 'deepStrata', progress: tech.cost - 0.1 },
    })
    vi.spyOn(Math, 'random').mockReturnValue(1)
    useGameStore.getState().advanceTick()
    const research = useGameStore.getState().research
    expect(research.researched).toContain('deepStrata')
    expect(research.current).toBeNull()
    expect(research.progress).toBe(0)
    expect(useGameStore.getState().events[0].message).toMatch(/Breakthrough/)
  })
})

describe('gameStore conquest colonization', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    })
    useBattleStore.getState().endBattle()
  })

  it('transfers a conquered world with pacification unrest and throne ownership', () => {
    const base = economyBaseState()
    const target = makeEnemySibling('ash-colony', 'kryll', 30)
    target.population = 800
    target.type = 'desert'
    useGameStore.setState({
      ...base,
      planets: [base.planets[0], target],
      fleet: makeFleet({ scout: 5 }),
    })
    useGameStore.getState().completeBattle('ash-colony', 1)
    const conquered = useGameStore.getState().planets.find((p) => p.id === 'ash-colony')
    expect(conquered?.owner).toBe('player')
    expect(conquered?.enemyFaction).toBeUndefined()
    expect(conquered?.occupationUnrest).toBeGreaterThan(0)
    expect(conquered?.population).toBeGreaterThanOrEqual(50)
  })
})
