import { describe, expect, it, beforeEach } from 'vitest'
import { SHIP_INFO } from './constants'
import { resolveFleetBattleDamage } from './doctrine'
import { applyFleetVeterancyDamage } from './veterancy'
import {
  formatShipyardRequirementHint,
  getShipCost,
  meetsShipyardRequirement,
} from './engine'
import { isAffordable } from './affordability'
import { makeFleet, makeResources, playerPlanetWithBuildings } from './testFixtures'
import { createInitialState } from './initialState'
import { useGameStore } from '../store/gameStore'

describe('Dominion Battleship definition', () => {
  it('outguns the carrier and carries a significant alloy cost', () => {
    expect(SHIP_INFO.battleship.attackPower).toBeGreaterThan(SHIP_INFO.carrier.attackPower)
    expect(SHIP_INFO.battleship.buildTime).toBeGreaterThan(SHIP_INFO.carrier.buildTime)
    expect(SHIP_INFO.battleship.cost.alloys).toBe(120)
    expect(SHIP_INFO.battleship.minShipyardLevel).toBe(5)
    expect(SHIP_INFO.carrier.minShipyardLevel).toBe(0)
  })
})

describe('battleship shipyard gating', () => {
  it('requires a tier-5 Void Forge Annexe', () => {
    const tier4 = playerPlanetWithBuildings([{ type: 'shipyard', level: 4 }])
    const tier5 = playerPlanetWithBuildings([{ type: 'shipyard', level: 5 }])

    expect(meetsShipyardRequirement('battleship', [tier4])).toBe(false)
    expect(meetsShipyardRequirement('battleship', [tier5])).toBe(true)
    expect(formatShipyardRequirementHint('battleship', [tier4])).toMatch(/tier 5/)
  })

  it('does not impose a tier gate on existing hull classes', () => {
    const noYard = playerPlanetWithBuildings([])
    const tier1 = playerPlanetWithBuildings([{ type: 'shipyard', level: 1 }])
    expect(meetsShipyardRequirement('carrier', [noYard])).toBe(true)
    expect(meetsShipyardRequirement('carrier', [tier1])).toBe(true)
    expect(formatShipyardRequirementHint('carrier', [noYard])).toBe('')
  })
})

describe('battleship affordability', () => {
  it('is unaffordable without alloys and minerals at posted cost', () => {
    const cost = getShipCost('battleship')
    expect(cost.alloys).toBe(120)
    const poor = makeResources({ minerals: 0, energy: 10_000, food: 0, credits: 10_000 })
    expect(isAffordable(poor, cost)).toBe(false)
    const stocked = makeResources({
      minerals: cost.minerals,
      energy: cost.energy,
      credits: cost.credits,
      alloys: cost.alloys,
    })
    expect(isAffordable(stocked, cost)).toBe(true)
  })
})

describe('commissioning a battleship', () => {
  beforeEach(() => {
    useGameStore.setState(createInitialState())
  })

  it('adds a battleship to the armada when requirements are met', () => {
    const cost = getShipCost('battleship')
    const home = playerPlanetWithBuildings([{ type: 'shipyard', level: 5 }], { id: 'terra-prime' })
    useGameStore.setState({
      planets: [home],
      resources: makeResources({
        minerals: cost.minerals + 100,
        energy: cost.energy + 100,
        credits: cost.credits + 100,
        alloys: cost.alloys + 10,
      }),
      fleet: makeFleet(),
    })

    useGameStore.getState().buildShip('battleship')
    for (let i = 0; i < SHIP_INFO.battleship.buildTime; i++) {
      useGameStore.getState().advanceTick()
    }
    expect(useGameStore.getState().fleet.battleship).toBe(1)
    expect(useGameStore.getState().resources.alloys).toBe(10)
  })

  it('does not commission when the forge tier is too low', () => {
    const cost = getShipCost('battleship')
    const home = playerPlanetWithBuildings([{ type: 'shipyard', level: 4 }], { id: 'terra-prime' })
    useGameStore.setState({
      planets: [home],
      resources: {
        minerals: cost.minerals,
        energy: cost.energy,
        food: 0,
        credits: cost.credits,
        alloys: cost.alloys,
      },
    })

    useGameStore.getState().buildShip('battleship')
    expect(useGameStore.getState().fleet.battleship).toBe(0)
  })
})

describe('battleship in combat modifiers', () => {
  it('flows through fleet battle doctrine and veterancy like other hulls', () => {
    const base = 100
    const dealt = resolveFleetBattleDamage(base, 'player', 'enemy', 'aggressive', 6, false)
    expect(dealt).toBeGreaterThan(base)
    const taken = resolveFleetBattleDamage(base, 'enemy', 'player', 'defensive', 6, true)
    expect(taken).toBeLessThan(base)

    const vetDealt = applyFleetVeterancyDamage(base, 'dealt', 6)
    expect(vetDealt).toBeGreaterThan(base)
  })
})