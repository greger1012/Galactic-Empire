import { describe, expect, it } from 'vitest'
import {
  INSURRECTION_DANGER_THRESHOLD,
  INSURRECTION_WARNING_THRESHOLD,
} from './insurrection'
import { CONTENTMENT_RIOTS_THRESHOLD } from './contentment'
import {
  countPlanetsWithAlerts,
  getMostUrgentPlanetId,
  getPlanetAlertSeverity,
  getPlanetAlerts,
  sortPlanetsByUrgency,
} from './planetAlerts'
import { makePlanet, playerPlanetWithBuildings } from './testFixtures'

describe('getPlanetAlerts', () => {
  it('returns no alerts for non-player worlds', () => {
    const enemy = makePlanet({ id: 'e', owner: 'enemy', insurrection: 99, contentment: 0 })
    expect(getPlanetAlerts(enemy)).toEqual([])
  })

  it('returns no alerts for a calm player world', () => {
    const calm = playerPlanetWithBuildings([], {
      contentment: 60,
      insurrection: 10,
    })
    expect(getPlanetAlerts(calm)).toEqual([])
  })

  it('warns on insurrection from the warning threshold up to danger', () => {
    const atWarning = playerPlanetWithBuildings([], {
      insurrection: INSURRECTION_WARNING_THRESHOLD,
    })
    const alerts = getPlanetAlerts(atWarning)
    expect(alerts).toHaveLength(1)
    expect(alerts[0]).toMatchObject({
      kind: 'insurrection',
      severity: 'warning',
      ariaLabel: `Insurrection ${INSURRECTION_WARNING_THRESHOLD}/100`,
    })
  })

  it('escalates to danger at the danger threshold', () => {
    const atDanger = playerPlanetWithBuildings([], {
      insurrection: INSURRECTION_DANGER_THRESHOLD,
    })
    const alerts = getPlanetAlerts(atDanger)
    expect(alerts[0]?.severity).toBe('danger')
    expect(alerts[0]?.ariaLabel).toBe(`Insurrection ${INSURRECTION_DANGER_THRESHOLD}/100`)
  })

  it('adds a riots alert in the riots contentment band', () => {
    const rioting = playerPlanetWithBuildings([], {
      contentment: CONTENTMENT_RIOTS_THRESHOLD - 1,
      insurrection: 0,
    })
    const alerts = getPlanetAlerts(rioting)
    expect(alerts).toHaveLength(1)
    expect(alerts[0]?.kind).toBe('riots')
    expect(alerts[0]?.severity).toBe('warning')
  })

  it('flags an incoming border raid as danger', () => {
    const raided = playerPlanetWithBuildings([], { raidIncoming: true })
    const alerts = getPlanetAlerts(raided)
    expect(alerts.some((a) => a.kind === 'raid' && a.severity === 'danger')).toBe(true)
    expect(getPlanetAlertSeverity(alerts)).toBe('danger')
  })

  it('can surface both insurrection and riots', () => {
    const both = playerPlanetWithBuildings([], {
      contentment: 5,
      insurrection: 90,
    })
    const kinds = getPlanetAlerts(both).map((a) => a.kind)
    expect(kinds).toContain('insurrection')
    expect(kinds).toContain('riots')
    expect(getPlanetAlertSeverity(getPlanetAlerts(both))).toBe('danger')
  })
})

describe('urgency ordering', () => {
  const calm = playerPlanetWithBuildings([], { id: 'calm', insurrection: 0, contentment: 70 })
  const warn = playerPlanetWithBuildings([], { id: 'warn', insurrection: 55, contentment: 50 })
  const hot = playerPlanetWithBuildings([], { id: 'hot', insurrection: 85, contentment: 40 })
  const riotOnly = playerPlanetWithBuildings([], {
    id: 'riot',
    insurrection: 0,
    contentment: 3,
  })

  it('counts only worlds with alerts', () => {
    expect(countPlanetsWithAlerts([calm, warn, hot, riotOnly])).toBe(3)
  })

  it('orders by highest insurrection first', () => {
    expect(sortPlanetsByUrgency([warn, hot, riotOnly]).map((p) => p.id)).toEqual([
      'hot',
      'warn',
      'riot',
    ])
    expect(getMostUrgentPlanetId([warn, hot, riotOnly])).toBe('hot')
  })
})