import type { ContentmentFactor } from './contentment'
import { isAffordable } from './affordability'
import type { Planet, ProductionRates, Resources } from './types'

export type GreatWorkId =
  | 'orbital-foundry'
  | 'hydroponic-arcology'
  | 'void-exchange'
  | 'bastion-shield'

export const GREAT_WORK_PRODUCTION_MULT = 1.15
export const BASTION_SHIELD_DEFENSE_BONUS = 15
export const GREAT_WORK_CANCEL_REFUND_RATIO = 0.5

export interface GreatWorkDefinition {
  id: GreatWorkId
  name: string
  cost: Resources
  cycles: number
  effectSummary: string
  productionMult?: Partial<Record<keyof ProductionRates, number>>
  defenseBonus?: number
  contentmentDelta?: number
  contentmentLabel?: string
}

export const GREAT_WORK_DEFINITIONS: Record<GreatWorkId, GreatWorkDefinition> = {
  'orbital-foundry': {
    id: 'orbital-foundry',
    name: 'Orbital Foundry',
    cost: { minerals: 300, energy: 150, food: 0, credits: 0, alloys: 0 },
    cycles: 8,
    effectSummary: 'Minerals and alloys output +15% on this throne world.',
    productionMult: { minerals: GREAT_WORK_PRODUCTION_MULT, alloys: GREAT_WORK_PRODUCTION_MULT },
  },
  'hydroponic-arcology': {
    id: 'hydroponic-arcology',
    name: 'Hydroponic Arcology',
    cost: { minerals: 200, energy: 0, food: 0, credits: 150, alloys: 0 },
    cycles: 6,
    effectSummary: 'Food output +15% and populace contentment +3 on this throne world.',
    productionMult: { food: GREAT_WORK_PRODUCTION_MULT },
    contentmentDelta: 3,
    contentmentLabel: 'Hydroponic Arcology',
  },
  'void-exchange': {
    id: 'void-exchange',
    name: 'Void Exchange',
    cost: { minerals: 0, energy: 100, food: 0, credits: 250, alloys: 0 },
    cycles: 7,
    effectSummary: 'Sovereign-mark yield +15% on this throne world.',
    productionMult: { credits: GREAT_WORK_PRODUCTION_MULT },
  },
  'bastion-shield': {
    id: 'bastion-shield',
    name: 'Bastion Shield',
    cost: { minerals: 250, energy: 250, food: 0, credits: 0, alloys: 0 },
    cycles: 8,
    effectSummary: 'Planetary aegis rating +15 when complete.',
    defenseBonus: BASTION_SHIELD_DEFENSE_BONUS,
  },
}

export const GREAT_WORK_ORDER: GreatWorkId[] = [
  'orbital-foundry',
  'hydroponic-arcology',
  'void-exchange',
  'bastion-shield',
]

export function isGreatWorkId(value: unknown): value is GreatWorkId {
  return typeof value === 'string' && value in GREAT_WORK_DEFINITIONS
}

export function normalizeGreatWorkId(value: unknown): GreatWorkId | undefined {
  return isGreatWorkId(value) ? value : undefined
}

function resolveGreatWorkCycles(planet: Planet): number {
  const raw = planet.greatWorkCyclesRemaining ?? 0
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) return 0
  return Math.floor(raw)
}

export function isGreatWorkInProgress(planet: Planet): boolean {
  if (planet.owner !== 'player') return false
  const id = normalizeGreatWorkId(planet.greatWorkId)
  if (!id) return false
  return resolveGreatWorkCycles(planet) > 0
}

export function isGreatWorkComplete(planet: Planet): boolean {
  if (planet.owner !== 'player') return false
  const id = normalizeGreatWorkId(planet.greatWorkId)
  if (!id) return false
  return resolveGreatWorkCycles(planet) === 0
}

export function planetCanStartGreatWork(planet: Planet): boolean {
  if (planet.owner !== 'player') return false
  if (planet.greatWorkId != null) return false
  return true
}

export function getGreatWorkCost(workId: GreatWorkId): Resources {
  return { ...GREAT_WORK_DEFINITIONS[workId].cost }
}

export function canAffordGreatWork(resources: Resources, workId: GreatWorkId): boolean {
  return isAffordable(resources, getGreatWorkCost(workId))
}

export function getGreatWorkStartBlockReason(
  planet: Planet,
  resources: Resources,
  workId: GreatWorkId
): string | null {
  if (planet.owner !== 'player') return 'Only imperial throne worlds may commission great works.'
  if (isGreatWorkComplete(planet)) return 'This world already hosts a completed great work.'
  if (isGreatWorkInProgress(planet)) return 'Another great work is already under construction here.'
  if (!canAffordGreatWork(resources, workId)) return 'Insufficient resources for this megaproject.'
  return null
}

export function greatWorkCancelRefund(workId: GreatWorkId): Resources {
  const cost = getGreatWorkCost(workId)
  return {
    minerals: Math.floor(cost.minerals * GREAT_WORK_CANCEL_REFUND_RATIO),
    energy: Math.floor(cost.energy * GREAT_WORK_CANCEL_REFUND_RATIO),
    food: Math.floor(cost.food * GREAT_WORK_CANCEL_REFUND_RATIO),
    credits: Math.floor(cost.credits * GREAT_WORK_CANCEL_REFUND_RATIO),
    alloys: Math.floor(cost.alloys * GREAT_WORK_CANCEL_REFUND_RATIO),
  }
}

export function greatWorkResourceMult(
  planet: Planet,
  resource: keyof ProductionRates
): number {
  if (!isGreatWorkComplete(planet)) return 1
  const id = normalizeGreatWorkId(planet.greatWorkId)
  if (!id) return 1
  return GREAT_WORK_DEFINITIONS[id].productionMult?.[resource] ?? 1
}

export function greatWorkProductionMults(planet: Planet): ProductionRates {
  return {
    minerals: greatWorkResourceMult(planet, 'minerals'),
    energy: greatWorkResourceMult(planet, 'energy'),
    food: greatWorkResourceMult(planet, 'food'),
    credits: greatWorkResourceMult(planet, 'credits'),
    alloys: greatWorkResourceMult(planet, 'alloys'),
  }
}

export function greatWorkDefenseBonus(planet: Planet): number {
  if (!isGreatWorkComplete(planet)) return 0
  const id = normalizeGreatWorkId(planet.greatWorkId)
  if (!id) return 0
  return GREAT_WORK_DEFINITIONS[id].defenseBonus ?? 0
}

export function greatWorkContentmentFactor(planet: Planet): ContentmentFactor | null {
  if (!isGreatWorkComplete(planet)) return null
  const id = normalizeGreatWorkId(planet.greatWorkId)
  if (!id) return null
  const def = GREAT_WORK_DEFINITIONS[id]
  if (def.contentmentDelta == null || !def.contentmentLabel) return null
  return {
    id: `great-work-${id}`,
    label: def.contentmentLabel,
    delta: def.contentmentDelta,
  }
}

export function tickPlanetGreatWork(planet: Planet): {
  patch: Partial<Planet>
  completed?: GreatWorkDefinition
} {
  if (!isGreatWorkInProgress(planet)) return { patch: {} }
  const id = normalizeGreatWorkId(planet.greatWorkId)
  if (!id) return { patch: { greatWorkId: undefined, greatWorkCyclesRemaining: undefined } }

  const remaining = resolveGreatWorkCycles(planet) - 1
  if (remaining > 0) {
    return { patch: { greatWorkCyclesRemaining: remaining } }
  }
  return {
    patch: { greatWorkCyclesRemaining: undefined },
    completed: GREAT_WORK_DEFINITIONS[id],
  }
}

export function getGreatWorkProgressPercent(planet: Planet): number {
  const id = normalizeGreatWorkId(planet.greatWorkId)
  if (!id || !isGreatWorkInProgress(planet)) return 0
  const total = GREAT_WORK_DEFINITIONS[id].cycles
  const remaining = resolveGreatWorkCycles(planet)
  return Math.round(((total - remaining) / total) * 100)
}

export function formatGreatWorkCost(definition: GreatWorkDefinition): string {
  const parts: string[] = []
  if (definition.cost.minerals > 0) parts.push(`⛏️${definition.cost.minerals}`)
  if (definition.cost.energy > 0) parts.push(`⚡${definition.cost.energy}`)
  if (definition.cost.food > 0) parts.push(`🌾${definition.cost.food}`)
  if (definition.cost.credits > 0) parts.push(`⚜️${definition.cost.credits}`)
  if (definition.cost.alloys > 0) parts.push(`🔩${definition.cost.alloys}`)
  return parts.join(' · ')
}

export function greatWorkStartMessage(planetName: string, workName: string, cycles: number): string {
  return `${planetName} has broken ground on ${workName} — ${cycles} mandate cycle${
    cycles === 1 ? '' : 's'
  } until dedication.`
}

export function greatWorkCancelMessage(planetName: string, workName: string): string {
  return `${workName} construction halted on ${planetName}; half the commissioning tithe is returned.`
}

export function greatWorkCompleteMessage(planetName: string, workName: string): string {
  return `${workName} stands complete on ${planetName}. The void now reckons with its legacy.`
}

export function stripGreatWorkFromPlanet(planet: Planet): Partial<Planet> | null {
  if (planet.greatWorkId == null && planet.greatWorkCyclesRemaining == null) return null
  return { greatWorkId: undefined, greatWorkCyclesRemaining: undefined }
}

export function migratePlanetsGreatWorks(planets: Planet[]): Planet[] {
  return planets.map((p) => {
    if (p.owner !== 'player') {
      const strip = stripGreatWorkFromPlanet(p)
      if (!strip) return p
      return { ...p, ...strip }
    }

    const id = normalizeGreatWorkId(p.greatWorkId)
    const cycles = resolveGreatWorkCycles(p)
    const patch: Partial<Planet> = {}

    if (p.greatWorkId != null && !id) {
      patch.greatWorkId = undefined
      patch.greatWorkCyclesRemaining = undefined
    } else if (id && p.greatWorkId !== id) {
      patch.greatWorkId = id
    }

    if (id && cycles > 0 && p.greatWorkCyclesRemaining !== cycles) {
      patch.greatWorkCyclesRemaining = cycles
    } else if ((!id || cycles === 0) && p.greatWorkCyclesRemaining != null) {
      patch.greatWorkCyclesRemaining = undefined
    }

    if (Object.keys(patch).length === 0) return p
    return { ...p, ...patch }
  })
}
