import {
  BUILDING_INFO,
  PLANET_TYPE_INFO,
  SHIP_INFO,
} from './constants'
import { BUILDING_LORE } from './names'
import { buildEconomyLedger } from './economyLedger'
import { greatWorkDefenseBonus } from './greatWorks'
import { designationPopulationCapMult } from './worldDesignation'
import { getTechModifiers, type TechModifiers } from './research'
import { isAffordable } from './affordability'
import { DEFAULT_IMPERIAL_EDICT, type ImperialEdict } from './edicts'
import { DEFAULT_TITHE_RATE, type TitheRate } from './tithe'
import type { TreasuryActiveLoan } from './treasuryLoans'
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
    alloys: Math.floor(cost.alloys * mult),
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

export function getMaxPlayerShipyardLevel(planets: Planet[]): number {
  return planets
    .filter((p) => p.owner === 'player')
    .reduce((max, planet) => Math.max(max, getBuildingLevel(planet, 'shipyard')), 0)
}

export function meetsShipyardRequirement(shipType: ShipType, planets: Planet[]): boolean {
  const required = SHIP_INFO[shipType].minShipyardLevel
  if (required <= 0) return true
  return getMaxPlayerShipyardLevel(planets) >= required
}

export function formatShipyardRequirementHint(shipType: ShipType, planets: Planet[]): string {
  const required = SHIP_INFO[shipType].minShipyardLevel
  if (required <= 0) return ''
  const have = getMaxPlayerShipyardLevel(planets)
  if (have >= required) return ''
  const yard = BUILDING_LORE.shipyard.name
  return `Need ${yard} tier ${required} (highest tier ${have})`
}

export const EMPTY_FLEET: Fleet = {
  scout: 0,
  frigate: 0,
  destroyer: 0,
  carrier: 0,
  battleship: 0,
}

export function normalizeFleet(fleet: Partial<Fleet> | undefined, fallback: Fleet = EMPTY_FLEET): Fleet {
  return {
    scout: fleet?.scout ?? fallback.scout,
    frigate: fleet?.frigate ?? fallback.frigate,
    destroyer: fleet?.destroyer ?? fallback.destroyer,
    carrier: fleet?.carrier ?? fallback.carrier,
    battleship: fleet?.battleship ?? 0,
  }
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
    alloys: resources.alloys - cost.alloys,
  }
}

export function calculateProduction(
  planets: Planet[],
  mods: TechModifiers = NO_TECH,
  titheRate: TitheRate = DEFAULT_TITHE_RATE,
  imperialEdict: ImperialEdict = DEFAULT_IMPERIAL_EDICT,
  stockpile?: Resources,
  treasuryLoan?: TreasuryActiveLoan | null
): ProductionRates {
  return buildEconomyLedger(
    planets,
    mods,
    titheRate,
    imperialEdict,
    stockpile,
    treasuryLoan
  ).cycle.production
}

/** Total Noospheric Throne Node tiers across the empire; the source of research output. */
export function getThroneNodeLevels(planets: Planet[]): number {
  return planets
    .filter((p) => p.owner === 'player')
    .reduce((sum, p) => sum + getBuildingLevel(p, 'commandCenter'), 0)
}

export function calculateConsumption(
  planets: Planet[],
  mods: TechModifiers = NO_TECH,
  titheRate: TitheRate = DEFAULT_TITHE_RATE,
  imperialEdict: ImperialEdict = DEFAULT_IMPERIAL_EDICT,
  stockpile?: Resources,
  treasuryLoan?: TreasuryActiveLoan | null
): ProductionRates {
  return buildEconomyLedger(
    planets,
    mods,
    titheRate,
    imperialEdict,
    stockpile,
    treasuryLoan
  ).cycle.consumption
}

export interface ResourceCycleBreakdown {
  production: ProductionRates
  consumption: ProductionRates
  net: ProductionRates
}

/**
 * Pass the current stockpile so alloy foundries are limited by the inputs actually on hand;
 * without it foundry inputs are treated as fully covered.
 */
export function calculateResourceCycleDeltas(
  planets: Planet[],
  mods: TechModifiers = NO_TECH,
  titheRate: TitheRate = DEFAULT_TITHE_RATE,
  imperialEdict: ImperialEdict = DEFAULT_IMPERIAL_EDICT,
  stockpile?: Resources,
  treasuryLoan?: TreasuryActiveLoan | null
): ResourceCycleBreakdown {
  const { production, consumption, net } = buildEconomyLedger(
    planets,
    mods,
    titheRate,
    imperialEdict,
    stockpile,
    treasuryLoan
  ).cycle
  return { production, consumption, net }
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
  defense += greatWorkDefenseBonus(planet)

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
