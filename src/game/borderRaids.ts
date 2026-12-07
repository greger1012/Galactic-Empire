import { ENEMY_FACTIONS } from './constants'
import { createEvent } from './engine'
import { LORE } from './lore'
import { resolvePlanetGarrison, isHomeworld, resolvePlanetInsurrection } from './insurrection'
import { FOUNDING_SYSTEM_ID, planetsInSystem } from './starSystems'
import type { GameEvent, Planet, Resources } from './types'

export const DEFENSE_GRID_MAX_LEVEL = 3
export const DEFENSE_GRID_BASE_MINERAL_COST = 85
export const DEFENSE_GRID_BASE_ALLOY_COST = 18
export const DEFENSE_GRID_COST_LEVEL_MULT = 1.6
export const DEFENSE_GRID_UPKEEP_CREDITS_PER_LEVEL = 3

export const RAID_COOLDOWN_CYCLES = 15
export const RAID_BASE_CHANCE = 0.02
export const RAID_AGGRESSION_CHANCE_MULT = 0.035

export const RAID_STRENGTH_BASE = 6
export const RAID_STRENGTH_AGGRESSION_MULT = 16
export const RAID_STRENGTH_PROGRESS_EVERY_CYCLES = 45

export const RAID_DEFENSE_PER_GARRISON = 5
export const RAID_DEFENSE_PER_GRID = 8

export const RAID_RESOURCE_LOSS_FRACTION = 0.1
export const RAID_INSURRECTION_BUMP = 10

const RAID_LOSS_RESOURCES: (keyof Resources)[] = ['minerals', 'energy', 'food']

function raidRoll(planetId: string, tickCount: number): number {
  let h = tickCount * 2654435761
  for (let i = 0; i < planetId.length; i++) {
    h = Math.imul(h ^ planetId.charCodeAt(i), 3266489917)
  }
  return ((h >>> 0) % 1000) / 1000
}

export function isBorderWorld(planet: Planet, planets: Planet[]): boolean {
  if (planet.owner !== 'player') return false
  if (isHomeworld(planet)) return false
  const systemId = planet.systemId ?? FOUNDING_SYSTEM_ID
  const siblings = planetsInSystem(planets, systemId)
  return siblings.some((p) => p.owner === 'enemy' && p.id !== planet.id)
}

export interface AdjacentRivalThreat {
  factionId: string
  shortName: string
  aggression: number
}

export function getStrongestAdjacentRival(planet: Planet, planets: Planet[]): AdjacentRivalThreat | null {
  const systemId = planet.systemId ?? FOUNDING_SYSTEM_ID
  const enemies = planetsInSystem(planets, systemId).filter(
    (p) => p.owner === 'enemy' && p.id !== planet.id
  )
  let best: AdjacentRivalThreat | null = null
  for (const enemy of enemies) {
    const faction = ENEMY_FACTIONS.find((f) => f.id === enemy.enemyFaction)
    const aggression = faction?.aggression ?? 0.35
    if (!best || aggression > best.aggression) {
      best = {
        factionId: faction?.id ?? enemy.enemyFaction ?? 'unknown',
        shortName: faction?.shortName ?? 'Rival',
        aggression,
      }
    }
  }
  return best
}

export function getBorderRaidChance(aggression: number): number {
  return RAID_BASE_CHANCE + aggression * RAID_AGGRESSION_CHANCE_MULT
}

export function resolvePlanetDefenseGrid(planet: Planet): number {
  if (planet.owner !== 'player') return 0
  const value = planet.defenseGrid
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  return Math.min(DEFENSE_GRID_MAX_LEVEL, Math.max(0, Math.floor(value)))
}

export function resolvePlanetRaidCooldown(planet: Planet): number {
  const value = planet.raidCooldownCycles
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  return Math.max(0, Math.floor(value))
}

export function getDefenseGridUpgradeCost(currentLevel: number): Pick<Resources, 'minerals' | 'alloys'> | null {
  if (currentLevel >= DEFENSE_GRID_MAX_LEVEL) return null
  const tier = currentLevel + 1
  const mult = Math.pow(DEFENSE_GRID_COST_LEVEL_MULT, currentLevel)
  return {
    minerals: Math.ceil(DEFENSE_GRID_BASE_MINERAL_COST * tier * mult),
    alloys: Math.ceil(DEFENSE_GRID_BASE_ALLOY_COST * tier * mult),
  }
}

export function defenseGridUpkeepCredits(planet: Planet): number {
  return resolvePlanetDefenseGrid(planet) * DEFENSE_GRID_UPKEEP_CREDITS_PER_LEVEL
}

export function computeWorldRaidDefense(planet: Planet): number {
  const garrison = resolvePlanetGarrison(planet)
  const grid = resolvePlanetDefenseGrid(planet)
  return garrison * RAID_DEFENSE_PER_GARRISON + grid * RAID_DEFENSE_PER_GRID
}

export function computeRaidStrength(aggression: number, tickCount: number): number {
  const progressBonus = Math.floor(tickCount / RAID_STRENGTH_PROGRESS_EVERY_CYCLES)
  return RAID_STRENGTH_BASE + aggression * RAID_STRENGTH_AGGRESSION_MULT + progressBonus
}

export function applyRaidResourceLoss(resources: Resources): Resources {
  const next = { ...resources }
  for (const key of RAID_LOSS_RESOURCES) {
    const loss = Math.floor(resources[key] * RAID_RESOURCE_LOSS_FRACTION)
    next[key] = Math.max(0, resources[key] - loss)
  }
  return next
}

export function raidWarningMessage(planetName: string, rivalShortName: string): string {
  return `${rivalShortName} void-craft massing at the hyperlane—border raid inbound on ${planetName} next cycle.`
}

export function raidRepelledMessage(planetName: string, rivalShortName: string): string {
  return `Planetary Defense Grid and garrisons repelled a ${rivalShortName} border raid on ${planetName}—no losses.`
}

export function raidBreachedMessage(planetName: string, rivalShortName: string): string {
  return `${rivalShortName} strike elements breached ${planetName}; stockpiles raided and unrest spikes.`
}

export function defenseGridRaisedMessage(planetName: string, level: number): string {
  return `${LORE.defenseGrid.shortName} on ${planetName} raised to tier ${level}/${DEFENSE_GRID_MAX_LEVEL}.`
}

export interface BorderRaidResolution {
  planetId: string
  planetName: string
  rivalShortName: string
  breached: boolean
  defenseGridLevel: number
  garrisonLevel: number
}

export interface BorderRaidsTickResult {
  planets: Planet[]
  resources: Resources
  events: GameEvent[]
  /** Worlds whose defenses were overrun this cycle. */
  breachedCount: number
  raidResolutions: BorderRaidResolution[]
}

export function tickBorderRaids(
  planets: Planet[],
  resources: Resources,
  tickCount: number
): BorderRaidsTickResult {
  const events: GameEvent[] = []
  const raidResolutions: BorderRaidResolution[] = []
  let nextResources = resources
  let breachedCount = 0

  const nextPlanets = planets.map((planet) => {
    if (planet.owner !== 'player') return planet
    if (isHomeworld(planet)) {
      if (planet.raidIncoming) {
        return { ...planet, raidIncoming: undefined }
      }
      return planet
    }

    let updated = { ...planet }
    let cooldown = resolvePlanetRaidCooldown(updated)

    if (updated.raidIncoming) {
      const rival = getStrongestAdjacentRival(updated, planets)
      const aggression = rival?.aggression ?? 0.4
      const shortName = rival?.shortName ?? 'Rival'
      const raidStrength = computeRaidStrength(aggression, tickCount)
      const worldDefense = computeWorldRaidDefense(updated)

      const defenseGridLevel = resolvePlanetDefenseGrid(updated)
      const garrisonLevel = resolvePlanetGarrison(updated)
      if (raidStrength > worldDefense) {
        nextResources = applyRaidResourceLoss(nextResources)
        const insurrection = Math.min(
          100,
          resolvePlanetInsurrection(updated) + RAID_INSURRECTION_BUMP
        )
        updated = {
          ...updated,
          insurrection,
          raidIncoming: undefined,
          raidCooldownCycles: RAID_COOLDOWN_CYCLES,
          lastRaidTick: tickCount,
        }
        breachedCount += 1
        events.push(createEvent('danger', raidBreachedMessage(updated.name, shortName)))
        raidResolutions.push({
          planetId: updated.id,
          planetName: updated.name,
          rivalShortName: shortName,
          breached: true,
          defenseGridLevel,
          garrisonLevel,
        })
      } else {
        updated = {
          ...updated,
          raidIncoming: undefined,
          raidCooldownCycles: RAID_COOLDOWN_CYCLES,
          lastRaidTick: tickCount,
        }
        events.push(createEvent('success', raidRepelledMessage(updated.name, shortName)))
        raidResolutions.push({
          planetId: updated.id,
          planetName: updated.name,
          rivalShortName: shortName,
          breached: false,
          defenseGridLevel,
          garrisonLevel,
        })
      }
      return updated
    }

    if (cooldown > 0) {
      cooldown -= 1
      if (cooldown !== resolvePlanetRaidCooldown(updated)) {
        updated = {
          ...updated,
          raidCooldownCycles: cooldown > 0 ? cooldown : undefined,
        }
      }
      return updated
    }

    if (!isBorderWorld(updated, planets)) return updated

    const rival = getStrongestAdjacentRival(updated, planets)
    if (!rival) return updated

    const chance = getBorderRaidChance(rival.aggression)
    if (raidRoll(updated.id, tickCount) > chance) return updated

    updated = { ...updated, raidIncoming: true }
    events.push(createEvent('warning', raidWarningMessage(updated.name, rival.shortName)))
    return updated
  })

  return { planets: nextPlanets, resources: nextResources, events, breachedCount, raidResolutions }
}

export function migratePlanetsBorderRaids(planets: Planet[]): Planet[] {
  return planets.map((p) => {
    if (p.owner !== 'player') {
      if (
        p.defenseGrid === undefined &&
        p.raidCooldownCycles === undefined &&
        p.raidIncoming === undefined &&
        p.lastRaidTick === undefined
      ) {
        return p
      }
      return {
        ...p,
        defenseGrid: undefined,
        raidCooldownCycles: undefined,
        raidIncoming: undefined,
        lastRaidTick: undefined,
      }
    }
    const defenseGrid = resolvePlanetDefenseGrid(p)
    const raidCooldownCycles = resolvePlanetRaidCooldown(p)
    const raidIncoming = p.raidIncoming === true ? true : undefined
    const lastRaidTick =
      typeof p.lastRaidTick === 'number' && Number.isFinite(p.lastRaidTick)
        ? Math.floor(p.lastRaidTick)
        : undefined
    if (
      p.defenseGrid === defenseGrid &&
      p.raidCooldownCycles === (raidCooldownCycles > 0 ? raidCooldownCycles : undefined) &&
      p.raidIncoming === raidIncoming &&
      p.lastRaidTick === lastRaidTick
    ) {
      return p
    }
    const next: Planet = { ...p, defenseGrid }
    if (raidCooldownCycles > 0) {
      next.raidCooldownCycles = raidCooldownCycles
    } else {
      delete next.raidCooldownCycles
    }
    if (raidIncoming) {
      next.raidIncoming = true
    } else {
      delete next.raidIncoming
    }
    if (lastRaidTick !== undefined) {
      next.lastRaidTick = lastRaidTick
    } else {
      delete next.lastRaidTick
    }
    return next
  })
}

export function formatRaidRiskSummary(planet: Planet, planets: Planet[]): string {
  if (!isBorderWorld(planet, planets)) {
    return 'Interior world—no hyperlane raid risk.'
  }
  const rival = getStrongestAdjacentRival(planet, planets)
  if (!rival) return 'Border world—rival presence uncharted.'
  const chance = getBorderRaidChance(rival.aggression)
  const pct = Math.round(chance * 1000) / 10
  const cooldown = resolvePlanetRaidCooldown(planet)
  if (planet.raidIncoming) {
    return `Raid incoming next cycle—${rival.shortName} strike expected.`
  }
  if (cooldown > 0) {
    return `Border world—raid lull ${cooldown} cycle${cooldown === 1 ? '' : 's'} (${pct}% base risk from ${rival.shortName}).`
  }
  return `Border world—~${pct}% raid chance/cycle from ${rival.shortName} aggression.`
}