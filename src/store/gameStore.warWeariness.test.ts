import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  WAR_WEARINESS_ASSAULT_LAUNCH_GAIN,
  WAR_WEARINESS_FAILED_ASSAULT_GAIN,
} from '../game/warWeariness'
import { makeEnemySibling, makeFleet, makePlanet, playerPlanetWithBuildings } from '../game/testFixtures'
import { FOUNDING_SYSTEM_ID } from '../game/starSystems'
import { createInitialState } from '../game/initialState'
import { useBattleStore } from './battleStore'
import { useGameStore } from './gameStore'

const TEST_FLEET = makeFleet({ scout: 8, frigate: 2, destroyer: 1 })

describe('gameStore war weariness', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    })
    useGameStore.getState().resetGame()
    useBattleStore.setState({ battle: null, orbital: null, isDragging: false })
    useGameStore.setState({ fleet: { ...TEST_FLEET }, warWeariness: 0, warWearinessQuietCycles: 0, paused: false })
  })

  it('rises when an assault is launched', () => {
    const enemy = makePlanet({ id: 'target', owner: 'enemy', defenseRating: 20 })
    useGameStore.setState({ planets: [enemy] })
    useGameStore.getState().initiateInvasion('target')
    expect(useGameStore.getState().warWeariness).toBe(WAR_WEARINESS_ASSAULT_LAUNCH_GAIN)
    expect(useGameStore.getState().warWearinessQuietCycles).toBe(0)
  })

  it('adds failed assault and hull loss weariness', () => {
    const enemy = makePlanet({ id: 'fail-target', owner: 'enemy' })
    useGameStore.setState({ planets: [enemy], warWeariness: WAR_WEARINESS_ASSAULT_LAUNCH_GAIN })
    useGameStore.getState().failBattle('fail-target')
    const after = useGameStore.getState()
    expect(after.warWeariness).toBeGreaterThan(
      WAR_WEARINESS_ASSAULT_LAUNCH_GAIN + WAR_WEARINESS_FAILED_ASSAULT_GAIN
    )
  })

  it('decays on advanceTick and grows quiet counter', () => {
    useGameStore.setState({ warWeariness: 18, warWearinessQuietCycles: 0, paused: false })
    useGameStore.getState().advanceTick()
    const after = useGameStore.getState()
    expect(after.warWeariness).toBeLessThan(18)
    expect(after.warWearinessQuietCycles).toBe(1)
  })

  it('rises when a border raid breaches during tick', () => {
    const enemy = makeEnemySibling('breach-rival', 'pirates', 90)
    const border = playerPlanetWithBuildings([], {
      id: 'breach-world',
      systemId: FOUNDING_SYSTEM_ID,
      raidIncoming: true,
      defenseRating: 1,
    })
    useGameStore.setState({
      ...createInitialState(),
      paused: false,
      planets: [border, enemy],
      warWeariness: 5,
      tickCount: 199,
    })
    useGameStore.getState().advanceTick()
    expect(useGameStore.getState().warWeariness).toBeGreaterThan(5)
  })
})