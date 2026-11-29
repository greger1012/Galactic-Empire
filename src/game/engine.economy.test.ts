import { describe, expect, it } from 'vitest'
import {
  calculateConsumption,
  calculatePlanetDefense,
  calculateProduction,
  canAfford,
  getBuildingLevel,
  getEffectiveMaxPopulation,
  getMinimumPopulation,
  getPopulationGrowthModifier,
  getShipCost,
  subtractResources,
} from './engine'
import { SHIP_INFO } from './constants'
import { getTechModifiers } from './research'
import { makePlanet, playerPlanetWithBuildings } from './testFixtures'

describe('calculateConsumption', () => {
  it('sums building upkeep and population food demand on player worlds', () => {
    const planet = playerPlanetWithBuildings([
      { type: 'extractionHub', level: 2 },
      { type: 'hydroponics', level: 1 },
    ])
    const consumption = calculateConsumption([planet])
    expect(consumption.energy).toBe(3)
    expect(consumption.food).toBe(1)
  })

  it('ignores enemy-held worlds', () => {
    const enemy = makePlanet({
      id: 'rival-forge',
      owner: 'enemy',
      population: 5000,
      buildings: [
        { type: 'extractionHub', level: 5 },
        { type: 'solarArray', level: 5 },
      ],
    })
    expect(calculateConsumption([enemy])).toEqual({
      minerals: 0,
      energy: 0,
      food: 0,
      credits: 0,
      alloys: 0,
    })
  })

  it('raises food demand on low-survivability worlds', () => {
    const desert = playerPlanetWithBuildings([], {
      id: 'dune',
      type: 'desert',
      population: 2000,
    })
    const terran = playerPlanetWithBuildings([], {
      id: 'home',
      type: 'terran',
      population: 2000,
    })
    expect(calculateConsumption([desert]).food).toBeGreaterThan(
      calculateConsumption([terran]).food
    )
  })
})

describe('calculateProduction planet modifiers', () => {
  it('applies type mineral bonus on mining worlds', () => {
    const desert = playerPlanetWithBuildings([{ type: 'extractionHub', level: 1 }], {
      type: 'desert',
    })
    const terran = playerPlanetWithBuildings([{ type: 'extractionHub', level: 1 }], {
      type: 'terran',
    })
    const desertRates = calculateProduction([desert], getTechModifiers([]))
    const terranRates = calculateProduction([terran], getTechModifiers([]))
    expect(desertRates.minerals).toBeCloseTo(terranRates.minerals * 1.35)
  })

  it('adds strategic credit income from chokepoint worlds', () => {
    const barren = playerPlanetWithBuildings([], {
      type: 'barren',
      id: 'choke',
    })
    const rates = calculateProduction([barren], getTechModifiers([]))
    expect(rates.credits).toBeCloseTo(28 / 5)
  })
})

describe('getShipCost', () => {
  it('returns base hull cost without military research', () => {
    const scout = getShipCost('scout', getTechModifiers([]))
    expect(scout).toEqual(SHIP_INFO.scout.cost)
  })

  it('applies void drydock ship discount', () => {
    const base = getShipCost('frigate', getTechModifiers([]))
    const discounted = getShipCost('frigate', getTechModifiers(['voidDrydocks']))
    expect(discounted.minerals).toBe(Math.floor(base.minerals * 0.85))
    expect(discounted.energy).toBe(Math.floor(base.energy * 0.85))
    expect(discounted.credits).toBe(Math.floor(base.credits * 0.85))
  })
})

describe('subtractResources and canAfford', () => {
  it('subtracts each resource lane independently', () => {
    const wallet = { minerals: 100, energy: 50, food: 20, credits: 10, alloys: 12 }
    const cost = { minerals: 30, energy: 10, food: 5, credits: 3, alloys: 4 }
    expect(subtractResources(wallet, cost)).toEqual({
      minerals: 70,
      energy: 40,
      food: 15,
      credits: 7,
      alloys: 8,
    })
    expect(canAfford(wallet, cost)).toBe(true)
    expect(canAfford(wallet, { ...cost, minerals: 200 })).toBe(false)
  })
})

describe('getBuildingLevel', () => {
  it('returns zero when the structure is absent', () => {
    const planet = playerPlanetWithBuildings([{ type: 'solarArray', level: 3 }])
    expect(getBuildingLevel(planet, 'extractionHub')).toBe(0)
    expect(getBuildingLevel(planet, 'solarArray')).toBe(3)
  })
})

describe('calculatePlanetDefense', () => {
  it('scales player garrison with aegis hardening research', () => {
    const planet = playerPlanetWithBuildings([{ type: 'shieldGenerator', level: 1 }], {
      population: 1000,
    })
    const base = calculatePlanetDefense(planet, getTechModifiers([]))
    const hardened = calculatePlanetDefense(planet, getTechModifiers(['aegisHardening']))
    expect(hardened).toBe(Math.floor(base * 1.2))
  })

  it('adds baseline bonus for enemy-held worlds', () => {
    const player = playerPlanetWithBuildings([], { population: 500 })
    const enemy = makePlanet({
      id: 'outpost',
      owner: 'enemy',
      population: 500,
      buildings: player.buildings,
      type: player.type,
    })
    expect(calculatePlanetDefense(enemy, getTechModifiers([]))).toBeGreaterThan(
      calculatePlanetDefense(player, getTechModifiers([]))
    )
  })
})

describe('population helpers', () => {
  it('stalls growth without empire food surplus', () => {
    const planet = playerPlanetWithBuildings([], { type: 'terran' })
    expect(getPopulationGrowthModifier(planet, false)).toBe(-1)
    expect(getPopulationGrowthModifier(planet, true)).toBe(1.2)
  })

  it('raises population cap with gravitic well anchors', () => {
    const planet = playerPlanetWithBuildings([], { maxPopulation: 4000 })
    expect(getEffectiveMaxPopulation(planet, getTechModifiers([]))).toBe(4000)
    expect(getEffectiveMaxPopulation(planet, getTechModifiers(['gravWells']))).toBe(5000)
  })

  it('sets minimum population by world specialization', () => {
    const barren = makePlanet({ id: 'gate', owner: 'player', type: 'barren' })
    const asteroid = makePlanet({ id: 'rock', owner: 'player', type: 'asteroid' })
    const terran = makePlanet({ id: 'home', owner: 'player', type: 'terran' })
    expect(getMinimumPopulation(barren)).toBe(25)
    expect(getMinimumPopulation(asteroid)).toBe(50)
    expect(getMinimumPopulation(terran)).toBe(100)
  })
})
