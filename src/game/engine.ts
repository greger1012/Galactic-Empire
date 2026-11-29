import {
  BUILDING_INFO,
  PLANET_TYPE_INFO,
  SHIP_INFO,
} from './constants'
import { contentmentProductionMult } from './contentment'
import { occupationProductionMult } from './conquestReprisal'
import {
  designationPopulationCapMult,
  designationResourceMult,
  designationRetoolingMult,
} from './worldDesignation'
import { getTechModifiers, type TechModifiers } from './research'
import { isAffordable } from './affordability'
import { DEFAULT_TITHE_RATE, type TitheRate, titheCreditMultiplier } from './tithe'
import { formatReadableResourceDelta } from './readableResourceNumber'
import type {
  BuildingType,
  Fleet,
  GameEvent,
  Planet,
  ProductionRates,
  Resources,
  ShipType,
} from './types'

let eventCounter = 0

const NO_TECH = getTechModifiers([])

function scaleCost(cost: Resources, mult: number): Resources {
  return {
    minerals: Math.floor(cost.minerals * mult),
    energy: Math.floor(cost.energy * mult),
    food: Math.floor(cost.food * mult),
    credits: Math.floor(cost.credits * mult),
  }
}

export function createEvent(
  type: GameEvent['type'],
  message: string
): GameEvent {
  return {
    id: `evt-${++eventCounter}`,
    timestamp: Date.now(),
    type,
    message,
  }
}

export function getBuildingLevel(
  planet: Planet,
  type: BuildingType
): number {
  return planet.buildings.find((b) => b.type === type)?.level ?? 0
}

export function getBuildingCost(
  type: BuildingType,
  currentLevel: number,
  mods: TechModifiers = NO_TECH
): Resources {
  const info = BUILDING_INFO[type]
  const multiplier = Math.pow(info.costMultiplier, currentLevel) * mods.buildingCostMult
  return scaleCost(info.baseCost, multiplier)
}

export function getShipCost(type: ShipType, mods: TechModifiers = NO_TECH): Resources {
  return scaleCost(SHIP_INFO[type].cost, mods.shipCostMult)
}

export function canAfford(resources: Resources, cost: Resources): boolean {
  return isAffordable(resources, cost)
}

export function subtractResources(
  resources: Resources,
  cost: Resources
): Resources {
  return {
    minerals: resources.minerals - cost.minerals,
    energy: resources.energy - cost.energy,
    food: resources.food - cost.food,
    credits: resources.credits - cost.credits,
  }
}

export function calculateProduction(
  planets: Planet[],
  mods: TechModifiers = NO_TECH,
  titheRate: TitheRate = DEFAULT_TITHE_RATE
): ProductionRates {
  const rates: ProductionRates = {
    minerals: 0,
    energy: 0,
    food: 0,
    credits: 0,
  }

  for (const planet of planets) {
    if (planet.owner !== 'player') continue
    const typeInfo = PLANET_TYPE_INFO[planet.type]
    const outputMult =
      occupationProductionMult(planet) *
      contentmentProductionMult(planet) *
      designationRetoolingMult(planet)

    for (const building of planet.buildings) {
      const info = BUILDING_INFO[building.type]
      if (info.produces) {
        for (const [key, value] of Object.entries(info.produces)) {
          const resource = key as keyof ProductionRates
          let amount = value * building.level
          if (resource === 'minerals') amount *= typeInfo.mineralBonus
          if (resource === 'energy') amount *= typeInfo.energyBonus
          if (resource === 'food') amount *= typeInfo.foodBonus
          if (resource === 'credits') amount *= typeInfo.creditBonus
          amount *= designationResourceMult(planet, resource)
          rates[resource] += amount * outputMult
        }
      }
    }

    if (typeInfo.strategicBonus > 0) {
      const creditBonus = designationResourceMult(planet, 'credits')
      rates.credits += (typeInfo.strategicBonus / 5) * outputMult * creditBonus
    }
  }

  rates.minerals *= mods.mineralMult
  rates.energy *= mods.energyMult
  rates.food *= mods.foodMult
  rates.credits *= mods.creditMult * titheCreditMultiplier(titheRate)

  return rates
}

/** Total Noospheric Throne Node tiers across the empire; the source of research output. */
export function getThroneNodeLevels(planets: Planet[]): number {
  return planets
    .filter((p) => p.owner === 'player')
    .reduce((sum, p) => sum + getBuildingLevel(p, 'commandCenter'), 0)
}

export function calculateConsumption(planets: Planet[]): ProductionRates {
  const consumption: ProductionRates = {
    minerals: 0,
    energy: 0,
    food: 0,
    credits: 0,
  }

  for (const planet of planets) {
    if (planet.owner !== 'player') continue
    const typeInfo = PLANET_TYPE_INFO[planet.type]
    const foodDemandMultiplier = 1 + (1 - typeInfo.survivability) * 1.5

    for (const building of planet.buildings) {
      const info = BUILDING_INFO[building.type]
      if (info.consumes) {
        for (const [key, value] of Object.entries(info.consumes)) {
          consumption[key as keyof ProductionRates] += value * building.level
        }
      }
    }

    consumption.food += Math.ceil((planet.population / 1000) * foodDemandMultiplier)
  }

  return consumption
}

export interface ResourceCycleBreakdown {
  production: ProductionRates
  consumption: ProductionRates
  net: ProductionRates
}

export function calculateResourceCycleDeltas(
  planets: Planet[],
  mods: TechModifiers = NO_TECH,
  titheRate: TitheRate = DEFAULT_TITHE_RATE
): ResourceCycleBreakdown {
  const production = calculateProduction(planets, mods, titheRate)
  const consumption = calculateConsumption(planets)
  return {
    production,
    consumption,
    net: {
      minerals: production.minerals - consumption.minerals,
      energy: production.energy - consumption.energy,
      food: production.food - consumption.food,
      credits: production.credits - consumption.credits,
    },
  }
}

function formatCycleAmount(value: number): string {
  const rounded = Math.round(value * 10) / 10
  if (Number.isInteger(rounded)) return String(rounded)
  return rounded.toFixed(1)
}

export function formatResourceDelta(net: number): string {
  return formatReadableResourceDelta(net)
}

export function formatResourceDeltaTooltip(
  production: number,
  consumption: number
): string {
  const prodPart =
    production > 0
      ? `+${formatCycleAmount(production)}`
      : formatCycleAmount(production)
  const upkeepPart =
    consumption > 0 ? formatCycleAmount(consumption) : '0'
  return `Production: ${prodPart} · Upkeep: ${upkeepPart}`
}

export function calculatePlanetDefense(
  planet: Planet,
  mods: TechModifiers = NO_TECH
): number {
  const typeInfo = PLANET_TYPE_INFO[planet.type]
  let defense = 10 + typeInfo.baseDefenseBonus + typeInfo.strategicBonus

  for (const building of planet.buildings) {
    const info = BUILDING_INFO[building.type]
    defense += info.defenseBonus * building.level
  }

  defense += Math.floor(planet.population / 500)

  if (planet.owner === 'enemy') {
    defense += 20
  } else {
    defense = Math.floor(defense * mods.defenseMult)
  }

  return defense
}

export function getPopulationGrowthModifier(planet: Planet, empireFoodSurplus: boolean): number {
  const typeInfo = PLANET_TYPE_INFO[planet.type]
  if (!empireFoodSurplus) return -1

  if (typeInfo.survivability >= 0.9) return 1.2
  if (typeInfo.survivability >= 0.7) return 1
  if (typeInfo.survivability >= 0.4) return 0.5
  return 0.2
}

export function getEffectiveMaxPopulation(
  planet: Planet,
  mods: TechModifiers = NO_TECH
): number {
  return Math.floor(
    planet.maxPopulation * mods.populationCapMult * designationPopulationCapMult(planet)
  )
}

export function getMinimumPopulation(planet: Planet): number {
  const typeInfo = PLANET_TYPE_INFO[planet.type]
  if (typeInfo.specialization === 'strategic') return 25
  if (typeInfo.survivability < 0.3) return 50
  return 100
}

export function getFleetPower(fleet: Fleet, mods: TechModifiers = NO_TECH): number {
  const base = (Object.keys(fleet) as ShipType[]).reduce(
    (total, type) => total + fleet[type] * SHIP_INFO[type].attackPower,
    0
  )
  return Math.floor(base * mods.fleetPowerMult)
}

export interface CombatResult {
  victory: boolean
  attackerLosses: Partial<Fleet>
  defenderLosses: number
  message: string
}

export function resolveCombat(
  attackingFleet: Fleet,
  defenseRating: number,
  planetName: string
): CombatResult {
  const attackPower = getFleetPower(attackingFleet)
  const defenseRoll = defenseRating * (0.8 + Math.random() * 0.4)
  const attackRoll = attackPower * (0.85 + Math.random() * 0.3)

  if (attackRoll > defenseRoll) {
    const lossRatio = Math.min(0.6, defenseRoll / attackRoll)
    const losses: Partial<Fleet> = {}
    for (const type of Object.keys(attackingFleet) as ShipType[]) {
      const count = attackingFleet[type]
      if (count > 0) {
        losses[type] = Math.max(0, Math.floor(count * lossRatio * (0.3 + Math.random() * 0.4)))
      }
    }
    return {
      victory: true,
      attackerLosses: losses,
      defenderLosses: defenseRating,
      message: `Victory! ${planetName} has been conquered!`,
    }
  }

  const losses: Partial<Fleet> = {}
  for (const type of Object.keys(attackingFleet) as ShipType[]) {
    losses[type] = attackingFleet[type]
  }
  return {
    victory: false,
    attackerLosses: losses,
    defenderLosses: 0,
    message: `Defeat at ${planetName}. Your fleet was destroyed.`,
  }
}

export function applyFleetLosses(fleet: Fleet, losses: Partial<Fleet>): Fleet {
  const result = { ...fleet }
  for (const type of Object.keys(losses) as ShipType[]) {
    result[type] = Math.max(0, result[type] - (losses[type] ?? 0))
  }
  return result
}

export function getTotalShips(fleet: Fleet): number {
  return Object.values(fleet).reduce((a, b) => a + b, 0)
}
