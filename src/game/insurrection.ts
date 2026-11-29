import { getContentmentLabel, resolvePlanetContentment } from './contentment'
import type { ImperialEdict } from './edicts'
import type { Planet } from './types'

export const INSURRECTION_MIN = 0
export const INSURRECTION_MAX = 100
export const INSURRECTION_RIOTS_GAIN = 12
export const INSURRECTION_UNREST_GAIN = 4
export const INSURRECTION_DECAY = 8
export const INSURRECTION_WARNING_THRESHOLD = 50
export const INSURRECTION_DANGER_THRESHOLD = 80
/** The throne world can teeter on the brink but never secedes. */
export const HOMEWORLD_INSURRECTION_CAP = 99
export const HOMEWORLD_PLANET_ID = 'terra-prime'

export const GARRISON_MAX_LEVEL = 3
export const GARRISON_BASE_CREDIT_COST = 60
export const GARRISON_UPKEEP_CREDITS_PER_LEVEL = 2
export const GARRISON_GAIN_REDUCTION_PER_LEVEL = 0.3
export const MARTIAL_LAW_INSURRECTION_GAIN_MULT = 0.5

export interface InsurrectionTickContext {
  imperialEdict: ImperialEdict
}

export type InsurrectionAlert = 'warning' | 'danger' | null

export interface InsurrectionTickResult {
  insurrection: number
  revolted: boolean
  alert: InsurrectionAlert
}

function clampInsurrection(value: number): number {
  return Math.min(INSURRECTION_MAX, Math.max(INSURRECTION_MIN, Math.round(value)))
}

export function isHomeworld(planet: Pick<Planet, 'id'>): boolean {
  return planet.id === HOMEWORLD_PLANET_ID
}

export function resolvePlanetInsurrection(planet: Planet): number {
  if (planet.owner !== 'player') return 0
  const value = planet.insurrection
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  return clampInsurrection(value)
}

export function resolvePlanetGarrison(planet: Planet): number {
  if (planet.owner !== 'player') return 0
  const value = planet.garrison
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  return Math.min(GARRISON_MAX_LEVEL, Math.max(0, Math.floor(value)))
}

export function getGarrisonRaiseCost(currentLevel: number): number | null {
  if (currentLevel >= GARRISON_MAX_LEVEL) return null
  return GARRISON_BASE_CREDIT_COST * (Math.max(0, currentLevel) + 1)
}

export function garrisonUpkeepCredits(planet: Planet): number {
  return resolvePlanetGarrison(planet) * GARRISON_UPKEEP_CREDITS_PER_LEVEL
}

export function insurrectionGainMult(garrison: number, imperialEdict: ImperialEdict): number {
  const garrisonMult = Math.max(0, 1 - garrison * GARRISON_GAIN_REDUCTION_PER_LEVEL)
  const edictMult = imperialEdict === 'martial-law' ? MARTIAL_LAW_INSURRECTION_GAIN_MULT : 1
  return garrisonMult * edictMult
}

/** Signed change to the meter this cycle; positive while the populace riots or seethes. */
export function getInsurrectionDelta(planet: Planet, ctx: InsurrectionTickContext): number {
  const label = getContentmentLabel(resolvePlanetContentment(planet))
  const baseGain =
    label === 'Riots' ? INSURRECTION_RIOTS_GAIN : label === 'Unrest' ? INSURRECTION_UNREST_GAIN : 0
  if (baseGain === 0) return -INSURRECTION_DECAY
  return Math.round(baseGain * insurrectionGainMult(resolvePlanetGarrison(planet), ctx.imperialEdict))
}

export function tickPlanetInsurrection(
  planet: Planet,
  ctx: InsurrectionTickContext
): InsurrectionTickResult {
  const current = resolvePlanetInsurrection(planet)
  if (planet.owner !== 'player') {
    return { insurrection: current, revolted: false, alert: null }
  }

  let next = clampInsurrection(current + getInsurrectionDelta(planet, ctx))
  if (isHomeworld(planet)) next = Math.min(HOMEWORLD_INSURRECTION_CAP, next)

  const revolted = next >= INSURRECTION_MAX
  let alert: InsurrectionAlert = null
  if (!revolted) {
    if (current < INSURRECTION_DANGER_THRESHOLD && next >= INSURRECTION_DANGER_THRESHOLD) {
      alert = 'danger'
    } else if (current < INSURRECTION_WARNING_THRESHOLD && next >= INSURRECTION_WARNING_THRESHOLD) {
      alert = 'warning'
    }
  }

  return { insurrection: next, revolted, alert }
}

/** Strips imperial administration from a world that has thrown off Throne law. */
export function revoltPlanet(planet: Planet): Planet {
  return {
    ...planet,
    owner: 'enemy',
    enemyFaction: undefined,
    contentment: undefined,
    occupationUnrest: undefined,
    insurrection: undefined,
    garrison: undefined,
    designationRetooling: undefined,
    greatWorkId: undefined,
    greatWorkCyclesRemaining: undefined,
  }
}

export function migratePlanetsInsurrection(planets: Planet[]): Planet[] {
  return planets.map((p) => {
    if (p.owner !== 'player') {
      if (p.insurrection === undefined && p.garrison === undefined) return p
      return { ...p, insurrection: undefined, garrison: undefined }
    }
    const insurrection = resolvePlanetInsurrection(p)
    const garrison = resolvePlanetGarrison(p)
    if (p.insurrection === insurrection && p.garrison === garrison) return p
    return { ...p, insurrection, garrison }
  })
}

export function formatInsurrectionDrivers(): string {
  return (
    `Insurrection rises +${INSURRECTION_RIOTS_GAIN}/cycle while the populace riots and ` +
    `+${INSURRECTION_UNREST_GAIN}/cycle in unrest; otherwise it cools −${INSURRECTION_DECAY}/cycle. ` +
    `Each garrison level cuts gains by ${Math.round(GARRISON_GAIN_REDUCTION_PER_LEVEL * 100)}% and ` +
    `Martial Law halves them. At ${INSURRECTION_MAX} the world revolts and leaves the mandate; ` +
    `the throne world holds at ${HOMEWORLD_INSURRECTION_CAP}.`
  )
}

export function insurrectionWarningMessage(planetName: string, value: number): string {
  return `Seditious cells organize on ${planetName} — insurrection at ${value}/100. Restore order or raise a garrison.`
}

export function insurrectionDangerMessage(planetName: string, value: number): string {
  return `${planetName} stands on the brink of open revolt — insurrection at ${value}/100.`
}

export function planetRevoltMessage(planetName: string): string {
  return `Revolt! ${planetName} has thrown off Throne law and seceded from the mandate. Its garrison is lost.`
}

export function garrisonRaisedMessage(planetName: string, level: number, cost: number): string {
  return `Garrison on ${planetName} raised to level ${level}/${GARRISON_MAX_LEVEL} (−${cost} sovereign-marks).`
}
