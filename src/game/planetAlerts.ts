import {
  CONTENTMENT_RIOTS_THRESHOLD,
  getContentmentLabel,
  resolvePlanetContentment,
} from './contentment'
import {
  INSURRECTION_DANGER_THRESHOLD,
  INSURRECTION_MAX,
  INSURRECTION_WARNING_THRESHOLD,
  resolvePlanetInsurrection,
} from './insurrection'
import type { Planet } from './types'

export type PlanetAlertKind = 'insurrection' | 'riots' | 'raid'
export type PlanetAlertSeverity = 'warning' | 'danger'

export interface PlanetAlert {
  kind: PlanetAlertKind
  severity: PlanetAlertSeverity
  ariaLabel: string
}

export function getPlanetAlerts(planet: Planet): PlanetAlert[] {
  if (planet.owner !== 'player') return []

  const alerts: PlanetAlert[] = []

  if (planet.raidIncoming) {
    alerts.push({
      kind: 'raid',
      severity: 'danger',
      ariaLabel: 'Raid incoming next mandate cycle',
    })
  }

  const insurrection = resolvePlanetInsurrection(planet)

  if (insurrection >= INSURRECTION_WARNING_THRESHOLD) {
    const severity: PlanetAlertSeverity =
      insurrection >= INSURRECTION_DANGER_THRESHOLD ? 'danger' : 'warning'
    alerts.push({
      kind: 'insurrection',
      severity,
      ariaLabel: `Insurrection ${insurrection}/${INSURRECTION_MAX}`,
    })
  }

  const contentment = resolvePlanetContentment(planet)
  if (getContentmentLabel(contentment) === 'Riots') {
    alerts.push({
      kind: 'riots',
      severity: 'warning',
      ariaLabel: `Riots — contentment ${contentment} (below ${CONTENTMENT_RIOTS_THRESHOLD})`,
    })
  }

  return alerts
}

export function getPlanetAlertSeverity(alerts: PlanetAlert[]): PlanetAlertSeverity | null {
  if (alerts.length === 0) return null
  return alerts.some((a) => a.severity === 'danger') ? 'danger' : 'warning'
}

export function buildPlanetAlertIndex(planets: Planet[]): Map<string, PlanetAlert[]> {
  const index = new Map<string, PlanetAlert[]>()
  for (const planet of planets) {
    if (planet.owner !== 'player') continue
    const alerts = getPlanetAlerts(planet)
    if (alerts.length > 0) {
      index.set(planet.id, alerts)
    }
  }
  return index
}

export function countPlanetsWithAlerts(planets: Planet[]): number {
  return buildPlanetAlertIndex(planets).size
}

/** Player worlds with alerts, highest insurrection first (then contentment ascending for riots pressure). */
export function sortPlanetsByUrgency(planets: Planet[]): Planet[] {
  const alertIndex = buildPlanetAlertIndex(planets)
  return planets
    .filter((p) => alertIndex.has(p.id))
    .sort((a, b) => {
      if (a.raidIncoming && !b.raidIncoming) return -1
      if (b.raidIncoming && !a.raidIncoming) return 1
      const insDiff = resolvePlanetInsurrection(b) - resolvePlanetInsurrection(a)
      if (insDiff !== 0) return insDiff
      return resolvePlanetContentment(a) - resolvePlanetContentment(b)
    })
}

export function getMostUrgentPlanetId(planets: Planet[]): string | null {
  const sorted = sortPlanetsByUrgency(planets)
  return sorted[0]?.id ?? null
}

export function summarizePlanetTroubleSpots(planets: Planet[]): {
  troubleSpotCount: number
  mostUrgentPlanetId: string | null
} {
  const alertIndex = buildPlanetAlertIndex(planets)
  if (alertIndex.size === 0) {
    return { troubleSpotCount: 0, mostUrgentPlanetId: null }
  }
  const urgent = planets
    .filter((planet) => alertIndex.has(planet.id))
    .sort((a, b) => {
      if (a.raidIncoming && !b.raidIncoming) return -1
      if (b.raidIncoming && !a.raidIncoming) return 1
      const insDiff = resolvePlanetInsurrection(b) - resolvePlanetInsurrection(a)
      if (insDiff !== 0) return insDiff
      return resolvePlanetContentment(a) - resolvePlanetContentment(b)
    })
  return { troubleSpotCount: alertIndex.size, mostUrgentPlanetId: urgent[0]?.id ?? null }
}