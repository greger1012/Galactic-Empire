import { FOUNDING_SYSTEM_ID, planetsInSystem } from './starSystems'
import { OCCUPATION_UNREST_CYCLES } from './conquestReprisal'
import type { Planet } from './types'
import type { TechModifiers } from './research'
import {
  DEFAULT_TITHE_RATE,
  type TitheRate,
  titheContentmentFactor,
} from './tithe'
import {
  DEFAULT_IMPERIAL_EDICT,
  applyEdictContentmentFloor,
  edictContentmentFactor,
  type ImperialEdict,
} from './edicts'
import { greatWorkContentmentFactor } from './greatWorks'
import { treasuryDefaultContentmentFactor } from './treasuryLoans'
import { designationContentmentFactor, designationPopulationCapMult } from './worldDesignation'
import { warWearinessContentmentFactor } from './warWeariness'

export const DEFAULT_CONTENTMENT = 60
export const INITIAL_HOME_CONTENTMENT = 68

export const CONTENTMENT_HIGH_THRESHOLD = 75
export const CONTENTMENT_STABLE_THRESHOLD = 55
export const CONTENTMENT_LOW_THRESHOLD = 30
export const CONTENTMENT_RIOTS_THRESHOLD = 10

export const CONTENTMENT_DRIFT_PER_TICK = 1

export const CONTENTMENT_HIGH_BONUS_MULT = 1.05
export const CONTENTMENT_UNREST_PENALTY_MULT = 0.92
export const CONTENTMENT_RIOTS_PENALTY_MULT = 0.85

const OVERCROWD_START_RATIO = 0.8
const OVERCROWD_MAX_PENALTY = 14
const FOOD_SHORTAGE_PENALTY = 12
const CREDIT_SHORTAGE_PENALTY = 8
const SYSTEM_CONTESTED_PENALTY = 10
const EMPIRE_AT_WAR_PENALTY = 6
const OCCUPATION_PENALTY = 18
const FOOD_SURPLUS_BONUS = 8
const CREDIT_SURPLUS_BONUS = 5
const STABLE_POP_BONUS = 6

export type ContentmentLabel = 'Content' | 'Stable' | 'Restless' | 'Unrest' | 'Riots'

export interface ContentmentFactor {
  id: string
  label: string
  delta: number
}

export interface ContentmentTickContext {
  planets: Planet[]
  empireNetFood: number
  empireNetCredits: number
  mods: TechModifiers
  titheRate?: TitheRate
  imperialEdict?: ImperialEdict
  breadAndCircusesActive?: boolean
  treasuryDefaultContentmentCycles?: number
  warWeariness?: number
  /** Optional precompute for mandate-cycle ticks (skips per-world system scans). */
  enemiesInSystemBySystemId?: ReadonlyMap<string, number>
  empireAtWar?: boolean
}

export function buildContentmentEnemyContext(
  planets: Planet[]
): Pick<ContentmentTickContext, 'enemiesInSystemBySystemId' | 'empireAtWar'> {
  const enemiesInSystemBySystemId = new Map<string, number>()
  let empireAtWar = false
  for (const planet of planets) {
    if (planet.owner !== 'enemy') continue
    empireAtWar = true
    const systemId = planet.systemId ?? FOUNDING_SYSTEM_ID
    enemiesInSystemBySystemId.set(
      systemId,
      (enemiesInSystemBySystemId.get(systemId) ?? 0) + 1
    )
  }
  return { enemiesInSystemBySystemId, empireAtWar }
}

export function clampContentment(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)))
}

export function resolvePlanetContentment(planet: Planet): number {
  if (planet.owner !== 'player') return DEFAULT_CONTENTMENT
  return clampContentment(planet.contentment ?? DEFAULT_CONTENTMENT)
}

export function migratePlanetsContentment(planets: Planet[]): Planet[] {
  return planets.map((p) => {
    if (p.owner !== 'player') return p
    if (typeof p.contentment === 'number' && Number.isFinite(p.contentment)) return p
    return { ...p, contentment: DEFAULT_CONTENTMENT }
  })
}

export function getContentmentLabel(value: number): ContentmentLabel {
  if (value < CONTENTMENT_RIOTS_THRESHOLD) return 'Riots'
  if (value < CONTENTMENT_LOW_THRESHOLD) return 'Unrest'
  if (value < CONTENTMENT_STABLE_THRESHOLD) return 'Restless'
  if (value >= CONTENTMENT_HIGH_THRESHOLD) return 'Content'
  return 'Stable'
}

export function getContentmentFactors(
  planet: Planet,
  ctx: ContentmentTickContext
): ContentmentFactor[] {
  const factors: ContentmentFactor[] = []
  const systemId = planet.systemId ?? FOUNDING_SYSTEM_ID
  const enemiesInSystem =
    ctx.enemiesInSystemBySystemId?.get(systemId) ??
    planetsInSystem(ctx.planets, systemId).filter((p) => p.owner === 'enemy').length
  const empireAtWar = ctx.empireAtWar ?? ctx.planets.some((p) => p.owner === 'enemy')

  if (ctx.empireNetFood < 0) {
    factors.push({ id: 'food', label: 'Empire food deficit', delta: -FOOD_SHORTAGE_PENALTY })
  } else if (ctx.empireNetFood > 2) {
    factors.push({ id: 'food-surplus', label: 'Ample provender', delta: FOOD_SURPLUS_BONUS })
  }

  if (ctx.empireNetCredits < 0) {
    factors.push({
      id: 'credits',
      label: 'Sovereign-mark levy strain',
      delta: -CREDIT_SHORTAGE_PENALTY,
    })
  } else if (ctx.empireNetCredits > 1) {
    factors.push({ id: 'credits-surplus', label: 'Trade surplus', delta: CREDIT_SURPLUS_BONUS })
  }

  const maxPop = Math.max(
    1,
    Math.floor(planet.maxPopulation * ctx.mods.populationCapMult * designationPopulationCapMult(planet))
  )
  const popRatio = planet.population / maxPop
  if (popRatio > OVERCROWD_START_RATIO) {
    const overcrowd =
      -Math.round(
        ((popRatio - OVERCROWD_START_RATIO) / (1 - OVERCROWD_START_RATIO)) * OVERCROWD_MAX_PENALTY
      ) || -1
    factors.push({ id: 'crowding', label: 'Overcrowding', delta: overcrowd })
  } else if (popRatio < 0.55 && planet.population >= 100) {
    factors.push({ id: 'room', label: 'Breathing room', delta: STABLE_POP_BONUS })
  }

  const unrest = planet.occupationUnrest ?? 0
  if (unrest > 0) {
    const scale = unrest / OCCUPATION_UNREST_CYCLES
    factors.push({
      id: 'occupation',
      label: 'Post-conquest pacification',
      delta: -Math.round(OCCUPATION_PENALTY * scale),
    })
  }

  if (enemiesInSystem > 0) {
    factors.push({ id: 'contested', label: 'Contested star system', delta: -SYSTEM_CONTESTED_PENALTY })
  }

  if (empireAtWar) {
    factors.push({ id: 'war', label: 'Wider mandate conflict', delta: -EMPIRE_AT_WAR_PENALTY })
  }

  const titheFactor = titheContentmentFactor(ctx.titheRate ?? DEFAULT_TITHE_RATE)
  if (titheFactor) {
    factors.push(titheFactor)
  }

  const designationFactor = designationContentmentFactor(planet)
  if (designationFactor) {
    factors.push(designationFactor)
  }

  const greatWorkFactor = greatWorkContentmentFactor(planet)
  if (greatWorkFactor) {
    factors.push(greatWorkFactor)
  }

  const edictFactor = edictContentmentFactor(
    ctx.imperialEdict ?? DEFAULT_IMPERIAL_EDICT,
    ctx.breadAndCircusesActive ?? true
  )
  if (edictFactor) {
    factors.push(edictFactor)
  }

  const treasuryDefaultFactor = treasuryDefaultContentmentFactor(
    ctx.treasuryDefaultContentmentCycles
  )
  if (treasuryDefaultFactor) {
    factors.push(treasuryDefaultFactor)
  }

  const wearinessFactor = warWearinessContentmentFactor(ctx.warWeariness)
  if (wearinessFactor) {
    factors.push(wearinessFactor)
  }

  return factors
}

export function getContentmentTarget(planet: Planet, ctx: ContentmentTickContext): number {
  const factors = getContentmentFactors(planet, ctx)
  const raw = DEFAULT_CONTENTMENT + factors.reduce((sum, f) => sum + f.delta, 0)
  const clamped = clampContentment(raw)
  return applyEdictContentmentFloor(
    clamped,
    ctx.imperialEdict ?? DEFAULT_IMPERIAL_EDICT,
    planet.owner
  )
}

export function driftContentmentToward(current: number, target: number): number {
  const clamped = clampContentment(current)
  if (clamped === target) return clamped
  if (clamped < target) {
    return clampContentment(clamped + CONTENTMENT_DRIFT_PER_TICK)
  }
  return clampContentment(clamped - CONTENTMENT_DRIFT_PER_TICK)
}

export function tickPlanetContentment(
  planet: Planet,
  ctx: ContentmentTickContext
): Pick<Planet, 'contentment'> | Record<string, never> {
  if (planet.owner !== 'player') return {}
  const current = resolvePlanetContentment(planet)
  const target = getContentmentTarget(planet, ctx)
  const next = driftContentmentToward(current, target)
  if (next === current) return {}
  return { contentment: next }
}

export function contentmentProductionMult(planet: Planet): number {
  if (planet.owner !== 'player') return 1
  const value = resolvePlanetContentment(planet)
  if (value < CONTENTMENT_RIOTS_THRESHOLD) return CONTENTMENT_RIOTS_PENALTY_MULT
  if (value < CONTENTMENT_LOW_THRESHOLD) return CONTENTMENT_UNREST_PENALTY_MULT
  if (value >= CONTENTMENT_HIGH_THRESHOLD) return CONTENTMENT_HIGH_BONUS_MULT
  return 1
}

export function formatContentmentFactorBreakdown(factors: ContentmentFactor[]): string {
  if (factors.length === 0) {
    return 'No strong pressures — populace holds near baseline contentment.'
  }
  return factors
    .map((f) => `${f.label}: ${f.delta >= 0 ? '+' : ''}${f.delta}`)
    .join(' · ')
}

export function conquestContentmentStart(): number {
  return 28
}