import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  applyFleetLosses,
  calculateProduction,
  getBuildingCost,
  getFleetPower,
  getThroneNodeLevels,
  getTotalShips,
  resolveCombat,
} from './engine'
import { getTechModifiers } from './research'
import { DEFAULT_TITHE_RATE } from './tithe'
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

  it('leaves credits unchanged under standard tithe and scales under heavy levy', () => {
    const planet = playerPlanetWithBuildings([{ type: 'commandCenter', level: 1 }])
    const standard = calculateProduction([planet], getTechModifiers([]), DEFAULT_TITHE_RATE)
    const heavy = calculateProduction([planet], getTechModifiers([]), 'heavy')
    expect(heavy.credits).toBeCloseTo(standard.credits * 1.2)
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

describe('fleet power and abstract combat', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('sums attack power across hull types with military tech', () => {
    const fleet = { scout: 2, frigate: 1, destroyer: 1, carrier: 0, battleship: 0 }
    const base = getFleetPower(fleet, getTechModifiers([]))
    const boosted = getFleetPower(fleet, getTechModifiers(['lanceCalibration']))
    expect(base).toBe(2 * 5 + 15 + 40)
    expect(boosted).toBe(Math.floor(base * 1.15))
  })

  it('subtracts partial losses without dropping below zero', () => {
    const fleet = { scout: 5, frigate: 3, destroyer: 0, carrier: 0, battleship: 0 }
    const next = applyFleetLosses(fleet, { scout: 2, frigate: 10 })
    expect(next).toEqual({ scout: 3, frigate: 0, destroyer: 0, carrier: 0, battleship: 0 })
  })

  it('declares victory when attack roll exceeds defense roll', () => {
    const random = vi.spyOn(Math, 'random')
    random.mockReturnValueOnce(0).mockReturnValueOnce(0)
    const fleet = { scout: 0, frigate: 10, destroyer: 5, carrier: 2, battleship: 0 }
    const result = resolveCombat(fleet, 15, 'Test World')
    expect(result.victory).toBe(true)
    expect(result.message).toMatch(/conquered/)
    expect(result.defenderLosses).toBe(15)
  })

  it('wipes the attacking fleet on defeat', () => {
    vi.spyOn(Math, 'random').mockReturnValueOnce(1).mockReturnValueOnce(1)
    const fleet = { scout: 2, frigate: 0, destroyer: 0, carrier: 0, battleship: 0 }
    const result = resolveCombat(fleet, 200, 'Fortress')
    expect(result.victory).toBe(false)
    const remaining = applyFleetLosses(fleet, result.attackerLosses)
    expect(getTotalShips(remaining)).toBe(0)
  })
})