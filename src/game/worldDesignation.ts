import type { ContentmentFactor } from './contentment'
import type { Planet, ProductionRates } from './types'

export type WorldDesignationId =
  | 'unassigned'
  | 'forge'
  | 'agri'
  | 'hive'
  | 'trade'

export const DEFAULT_WORLD_DESIGNATION: WorldDesignationId = 'unassigned'

export const WORLD_DESIGNATION_ORDER: WorldDesignationId[] = [
  'unassigned',
  'forge',
  'agri',
  'hive',
  'trade',
]

export const WORLD_DESIGNATION_LABELS: Record<WorldDesignationId, string> = {
  unassigned: 'Unassigned',
  forge: 'Forge World',
  agri: 'Agri World',
  hive: 'Hive World',
  trade: 'Trade World',
}

/** Mandate cycles of reduced yield after retooling a world's industrial designation. */
export const DESIGNATION_RETOOLING_CYCLES = 3

/** Output multiplier while designation retooling is in progress. */
export const DESIGNATION_RETOOLING_OUTPUT_MULT = 0.65

/** Sovereign-mark cost to change industrial designation (same assignment is free). */
export const DESIGNATION_CHANGE_CREDIT_COST = 120

const OUTPUT_MULT: Record<
  WorldDesignationId,
  Partial<Record<keyof ProductionRates, number>>
> = {
  unassigned: {},
  forge: { minerals: 1.25, energy: 1.25, food: 0.8, alloys: 1.25 },
  agri: { food: 1.3, minerals: 0.85 },
  hive: {},
  trade: { credits: 1.25, minerals: 0.9 },
}

const CONTENTMENT_DELTA: Record<WorldDesignationId, number> = {
  unassigned: 0,
  forge: -4,
  agri: 0,
  hive: -6,
  trade: 0,
}

const CONTENTMENT_FACTOR_LABELS: Partial<Record<WorldDesignationId, string>> = {
  forge: 'Forge smog',
  hive: 'Hive crowding',
}

const POPULATION_CAP_MULT: Record<WorldDesignationId, number> = {
  unassigned: 1,
  forge: 1,
  agri: 1,
  hive: 1.15,
  trade: 1,
}

export function isWorldDesignationId(value: unknown): value is WorldDesignationId {
  return typeof value === 'string' && value in WORLD_DESIGNATION_LABELS
}

export function normalizeWorldDesignation(value: unknown): WorldDesignationId {
  return isWorldDesignationId(value) ? value : DEFAULT_WORLD_DESIGNATION
}

export function resolvePlanetDesignation(planet: Planet): WorldDesignationId {
  if (planet.owner !== 'player') return DEFAULT_WORLD_DESIGNATION
  return normalizeWorldDesignation(planet.worldDesignation)
}

export function migratePlanetsWorldDesignation(planets: Planet[]): Planet[] {
  return planets.map((p) => {
    if (p.owner !== 'player') return p
    const designation = normalizeWorldDesignation(p.worldDesignation)
    const retooling = resolveRetoolingCycles(p)
    const patch: Partial<Planet> = {}
    if (p.worldDesignation !== designation) patch.worldDesignation = designation
    if (retooling > 0 && p.designationRetooling !== retooling) {
      patch.designationRetooling = retooling
    } else if (retooling === 0 && p.designationRetooling != null && p.designationRetooling > 0) {
      patch.designationRetooling = undefined
    }
    if (Object.keys(patch).length === 0) return p
    return { ...p, ...patch }
  })
}

function resolveRetoolingCycles(planet: Planet): number {
  const raw = planet.designationRetooling ?? 0
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) return 0
  return Math.floor(raw)
}

export function designationResourceMult(
  planet: Planet,
  resource: keyof ProductionRates
): number {
  const id = resolvePlanetDesignation(planet)
  return OUTPUT_MULT[id][resource] ?? 1
}

export function designationRetoolingMult(planet: Planet): number {
  if (planet.owner !== 'player') return 1
  return resolveRetoolingCycles(planet) > 0 ? DESIGNATION_RETOOLING_OUTPUT_MULT : 1
}

export function designationPopulationCapMult(planet: Planet): number {
  if (planet.owner !== 'player') return 1
  return POPULATION_CAP_MULT[resolvePlanetDesignation(planet)]
}

export function designationContentmentFactor(planet: Planet): ContentmentFactor | null {
  if (planet.owner !== 'player') return null
  const id = resolvePlanetDesignation(planet)
  const delta = CONTENTMENT_DELTA[id]
  if (delta === 0) return null
  const label = CONTENTMENT_FACTOR_LABELS[id]
  if (!label) return null
  return { id: `designation-${id}`, label, delta }
}

export function formatDesignationEffectSummary(id: WorldDesignationId): string {
  const parts: string[] = []
  const mult = OUTPUT_MULT[id]
  if (mult.minerals && mult.minerals !== 1) {
    parts.push(`Minerals ${formatPct(mult.minerals)}`)
  }
  if (mult.energy && mult.energy !== 1) {
    parts.push(`Energy ${formatPct(mult.energy)}`)
  }
  if (mult.food && mult.food !== 1) {
    parts.push(`Food ${formatPct(mult.food)}`)
  }
  if (mult.credits && mult.credits !== 1) {
    parts.push(`Credits ${formatPct(mult.credits)}`)
  }
  if (mult.alloys && mult.alloys !== 1) {
    parts.push(`Alloys ${formatPct(mult.alloys)}`)
  }
  if (POPULATION_CAP_MULT[id] !== 1) {
    parts.push(`Population cap ${formatPct(POPULATION_CAP_MULT[id])}`)
  }
  const contentment = CONTENTMENT_DELTA[id]
  if (contentment !== 0) {
    parts.push(`Contentment ${contentment >= 0 ? '+' : ''}${contentment}`)
  }
  if (parts.length === 0) return 'No industrial specialization (default yields).'
  return parts.join(' · ')
}

function formatPct(mult: number): string {
  const pct = Math.round((mult - 1) * 100)
  if (pct === 0) return 'no change'
  return `${pct > 0 ? '+' : ''}${pct}%`
}

export function designationChangeMessage(
  planetName: string,
  label: string,
  retoolingLeft: number
): string {
  if (retoolingLeft <= 0) {
    return `${planetName} now operates as a ${label}; retooling complete.`
  }
  return `${planetName} retooling as ${label} — ${retoolingLeft} mandate cycle${
    retoolingLeft === 1 ? '' : 's'
  } until full yield (${Math.round(DESIGNATION_RETOOLING_OUTPUT_MULT * 100)}%).`
}
