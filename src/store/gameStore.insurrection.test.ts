import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { calculateConsumption } from '../game/engine'
import { createInitialState } from '../game/initialState'
import {
  GARRISON_BASE_CREDIT_COST,
  GARRISON_MAX_LEVEL,
  GARRISON_UPKEEP_CREDITS_PER_LEVEL,
  HOMEWORLD_INSURRECTION_CAP,
  HOMEWORLD_PLANET_ID,
} from '../game/insurrection'
import { makeEnemySibling, playerPlanetWithBuildings } from '../game/testFixtures'
import { useBattleStore } from './battleStore'
import { useGameStore } from './gameStore'

const HOME_BUILDINGS = [
  { type: 'extractionHub' as const, level: 1 },
  { type: 'solarArray' as const, level: 1 },
  { type: 'hydroponics' as const, level: 2 },
]

function baseState() {
  const initial = createInitialState()
  return {
    ...initial,
    tutorial: { completed: true, stepIndex: 0 },
    paused: false,
    events: [],
    tickCount: 1,
    resources: { minerals: 1000, energy: 1000, food: 1000, credits: 1000, alloys: 0 },
    planets: [
      playerPlanetWithBuildings(HOME_BUILDINGS, {
        id: HOMEWORLD_PLANET_ID,
        name: 'Helios Prime',
        contentment: 68,
      }),
      playerPlanetWithBuildings([], {
        id: 'riot-world',
        name: 'Dim Reach',
        contentment: 3,
        insurrection: 95,
        garrison: 1,
      }),
      makeEnemySibling('rival'),
    ],
  }
}

describe('gameStore insurrection', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    })
    useBattleStore.getState().endBattle()
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    useGameStore.setState(baseState())
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('revolts a rioting colony at 100 and logs it', () => {
    useGameStore.getState().advanceTick()
    const state = useGameStore.getState()
    const rebel = state.planets.find((p) => p.id === 'riot-world')
    expect(rebel?.owner).toBe('enemy')
    expect(rebel?.garrison).toBeUndefined()
    expect(state.events.some((e) => e.type === 'danger' && /Revolt! Dim Reach/.test(e.message))).toBe(
      true
    )
  })

  it('stops charging garrison upkeep once a world revolts', () => {
    const before = calculateConsumption(useGameStore.getState().planets).credits
    useGameStore.getState().advanceTick()
    const after = calculateConsumption(useGameStore.getState().planets).credits
    expect(before - after).toBe(GARRISON_UPKEEP_CREDITS_PER_LEVEL)
  })

  it('holds the homeworld at 99 instead of revolting', () => {
    useGameStore.setState({
      planets: [
        playerPlanetWithBuildings(HOME_BUILDINGS, {
          id: HOMEWORLD_PLANET_ID,
          name: 'Helios Prime',
          contentment: 2,
          insurrection: 98,
        }),
        makeEnemySibling('rival'),
      ],
    })
    useGameStore.getState().advanceTick()
    useGameStore.getState().advanceTick()
    const home = useGameStore.getState().planets.find((p) => p.id === HOMEWORLD_PLANET_ID)
    expect(home?.owner).toBe('player')
    expect(home?.insurrection).toBe(HOMEWORLD_INSURRECTION_CAP)
  })

  it('writes a warning event when crossing 50', () => {
    useGameStore.setState({
      planets: [
        playerPlanetWithBuildings([], {
          id: 'colony',
          name: 'Ash Bastion',
          contentment: 3,
          insurrection: 45,
        }),
        makeEnemySibling('rival'),
      ],
    })
    useGameStore.getState().advanceTick()
    const state = useGameStore.getState()
    expect(state.planets[0].insurrection).toBe(57)
    expect(state.events.some((e) => e.type === 'warning' && /Ash Bastion/.test(e.message))).toBe(true)
  })

  it('leaves calm worlds without insurrection fields after a tick', () => {
    useGameStore.setState({
      planets: [
        playerPlanetWithBuildings(HOME_BUILDINGS, { id: HOMEWORLD_PLANET_ID, contentment: 68 }),
        makeEnemySibling('rival'),
      ],
    })
    useGameStore.getState().advanceTick()
    const home = useGameStore.getState().planets[0]
    expect(home.insurrection).toBeUndefined()
    expect(home.garrison).toBeUndefined()
  })

  it('raises a garrison level for credits up to the max', () => {
    const store = useGameStore.getState()
    store.raiseGarrison(HOMEWORLD_PLANET_ID)
    let state = useGameStore.getState()
    expect(state.planets[0].garrison).toBe(1)
    expect(state.resources.credits).toBe(1000 - GARRISON_BASE_CREDIT_COST)

    for (let i = 0; i < 5; i++) useGameStore.getState().raiseGarrison(HOMEWORLD_PLANET_ID)
    state = useGameStore.getState()
    expect(state.planets[0].garrison).toBe(GARRISON_MAX_LEVEL)
    expect(state.resources.credits).toBe(1000 - GARRISON_BASE_CREDIT_COST * (1 + 2 + 3))
  })

  it('refuses to raise a garrison without enough credits', () => {
    useGameStore.setState({ resources: { minerals: 0, energy: 0, food: 0, credits: 10, alloys: 0 } })
    useGameStore.getState().raiseGarrison(HOMEWORLD_PLANET_ID)
    const state = useGameStore.getState()
    expect(state.planets[0].garrison).toBeUndefined()
    expect(state.resources.credits).toBe(10)
    expect(state.events[0].message).toMatch(/Insufficient sovereign marks/)
  })
})
