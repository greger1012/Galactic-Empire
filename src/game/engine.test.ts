import { describe, expect, it } from 'vitest'
import {
  calculateProduction,
  getBuildingCost,
  getThroneNodeLevels,
} from './engine'
import { getTechModifiers } from './research'
import { makePlanet, playerPlanetWithBuildings } from './testFixtures'
import type { Planet } from './types'

describe('calculateProduction', () => {
  it('sums per-cycle output from player buildings with type bonuses', () => {
    const planet = playerPlanetWithBuildings([
      { type: 'extractionHub', level: 2 },
      { type: 'solarArray', level: 1 },
      { type: 'hydroponics', level: 1 },
    ])
    const rates = calculateProduction([planet], getTechModifiers([]))
    expect(rates.minerals).toBe(6)
    expect(rates.energy).toBe(4)
    expect(rates.food).toBeCloseTo(3.6)
    expect(rates.credits).toBe(0)
  })

  it('ignores enemy worlds and applies occupation output penalty', () => {
    const occupied: Planet = makePlanet({
      id: 'occupied',
      owner: 'player',
      occupationUnrest: 3,
      buildings: [{ type: 'extractionHub', level: 1 }],
    })
    const rates = calculateProduction([occupied], getTechModifiers([]))
    expect(rates.minerals).toBeCloseTo(3 * 0.68)
  })

  it('scales output with economy tech modifiers', () => {
    const planet = playerPlanetWithBuildings([{ type: 'extractionHub', level: 1 }])
    const mods = getTechModifiers(['deepStrata'])
    const rates = calculateProduction([planet], mods)
    expect(rates.minerals).toBeCloseTo(3 * 1.2)
  })
})

describe('getBuildingCost', () => {
  it('scales upgrade cost by building cost multiplier per level', () => {
    const atLevel0 = getBuildingCost('extractionHub', 0, getTechModifiers([]))
    expect(atLevel0.minerals).toBe(50)
    const atLevel2 = getBuildingCost('extractionHub', 2, getTechModifiers([]))
    expect(atLevel2.minerals).toBe(Math.floor(50 * 1.6 ** 2))
  })

  it('applies modular forges construction discount', () => {
    const base = getBuildingCost('commandCenter', 1, getTechModifiers([]))
    const discounted = getBuildingCost('commandCenter', 1, getTechModifiers(['modularForges']))
    expect(discounted.minerals).toBe(Math.floor(base.minerals * 0.85))
  })
})

describe('getThroneNodeLevels', () => {
  it('counts commandCenter tiers on player worlds only', () => {
    const planets: Planet[] = [
      playerPlanetWithBuildings([
        { type: 'commandCenter', level: 2 },
        { type: 'solarArray', level: 3 },
      ]),
      makePlanet({
        id: 'rival',
        owner: 'enemy',
        buildings: [{ type: 'commandCenter', level: 5 }],
      }),
      playerPlanetWithBuildings([{ type: 'commandCenter', level: 1 }], { id: 'colony' }),
    ]
    expect(getThroneNodeLevels(planets)).toBe(3)
  })
})