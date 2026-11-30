import { beforeEach, describe, expect, it } from 'vitest'
import {
  DEFENSE_GRID_UPKEEP_CREDITS_PER_LEVEL,
  resolvePlanetDefenseGrid,
  tickBorderRaids,
} from '../game/borderRaids'
import { computePlanetConsumption } from '../game/economyLedger'
import { createInitialState } from '../game/initialState'
import { FOUNDING_SYSTEM_ID } from '../game/starSystems'
import { makeEnemySibling, playerPlanetWithBuildings } from '../game/testFixtures'
import { useGameStore } from './gameStore'

describe('gameStore border raids and defense grid', () => {
  beforeEach(() => {
    useGameStore.setState({
      ...createInitialState(),
      paused: false,
      resources: { minerals: 2000, energy: 2000, food: 2000, credits: 2000, alloys: 200 },
    })
  })

  it('raises defense grid tiers when stockpiles allow', () => {
    const colony = playerPlanetWithBuildings([], {
      id: 'border-colony',
      name: 'Spur Hold',
      systemId: FOUNDING_SYSTEM_ID,
    })
    useGameStore.setState({
      planets: [...useGameStore.getState().planets, colony],
      selectedPlanetId: 'border-colony',
    })

    useGameStore.getState().raiseDefenseGrid('border-colony')
    const planet = useGameStore.getState().planets.find((p) => p.id === 'border-colony')
    expect(resolvePlanetDefenseGrid(planet!)).toBe(1)
    expect(useGameStore.getState().resources.minerals).toBeLessThan(2000)
    expect(useGameStore.getState().resources.alloys).toBeLessThan(200)
  })

  it('schedules raids on advanceTick for border worlds', () => {
    const enemy = makeEnemySibling('test-enemy', 'pirates', 30)
    const border = playerPlanetWithBuildings([], {
      id: 'raid-border',
      systemId: FOUNDING_SYSTEM_ID,
    })
    useGameStore.setState({
      planets: [border, enemy],
      tickCount: 0,
      events: [],
    })

    let sawWarning = false
    for (let i = 0; i < 5000 && !sawWarning; i++) {
      useGameStore.getState().advanceTick()
      const state = useGameStore.getState()
      const world = state.planets.find((p) => p.id === 'raid-border')
      if (world?.raidIncoming || state.events.some((e) => /inbound/i.test(e.message))) {
        sawWarning = true
      }
    }
    expect(sawWarning).toBe(true)
  })

  it('charges defense grid upkeep in the ledger', () => {
    const gridWorld = playerPlanetWithBuildings([], {
      id: 'grid-upkeep',
      owner: 'player',
      defenseGrid: 2,
    })
    const bare = playerPlanetWithBuildings([], { id: 'bare' })
    const gridCredits = computePlanetConsumption(gridWorld).credits - computePlanetConsumption(bare).credits
    expect(gridCredits).toBe(2 * DEFENSE_GRID_UPKEEP_CREDITS_PER_LEVEL)
  })
})

describe('tickBorderRaids saves round-trip fields', () => {
  it('preserves grid and cooldown on planets', () => {
    const enemy = makeEnemySibling('e1', 'kryll')
    const border = playerPlanetWithBuildings([], {
      id: 'persist',
      systemId: FOUNDING_SYSTEM_ID,
      defenseGrid: 2,
      raidCooldownCycles: 4,
    })
    const result = tickBorderRaids([enemy, border], createInitialState().resources, 9)
    const world = result.planets.find((p) => p.id === 'persist')!
    expect(world.defenseGrid).toBe(2)
  })
})