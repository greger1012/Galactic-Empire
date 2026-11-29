import { describe, expect, it } from 'vitest'
import { ENEMY_PLANETS } from './constants'
import {
  FACTION_PULSE_INTERVAL,
  getCyclesUntilPulse,
  previewFactionPulse,
  runFactionPulse,
} from './factionPulse'
import { FOUNDING_SYSTEM_ID } from './starSystems'
import { ZERO_RESOURCES } from './testFixtures'
import type { Planet } from './types'

const enemyPlanets: Planet[] = ENEMY_PLANETS.slice(0, 2).map((t, i) => ({
  ...t,
  id: `pulse-enemy-${i}`,
  owner: 'enemy' as const,
  systemId: FOUNDING_SYSTEM_ID,
  enemyFaction: t.enemyFaction ?? 'kryll',
  population: 500,
  maxPopulation: 2000,
  buildings: [],
  defenseRating: 35,
}))

describe('faction pulse cadence', () => {
  it('fires on every 15 mandate cycles', () => {
    expect(FACTION_PULSE_INTERVAL).toBe(15)
    expect(runFactionPulse(14, enemyPlanets, ZERO_RESOURCES).events).toHaveLength(0)
    expect(getCyclesUntilPulse(14)).toBe(1)
    expect(getCyclesUntilPulse(0)).toBe(15)
    expect(getCyclesUntilPulse(15)).toBe(15)
  })

  it('schedules the next pulse tick on the interval boundary', () => {
    const preview = previewFactionPulse(10, 'kryll', 0.6)
    expect(preview.pulseTick).toBe(15)
    expect(preview.pulseTick % FACTION_PULSE_INTERVAL).toBe(0)
  })

  it('may apply garrison reinforcements when pulse fires', () => {
    const tick = 15
    const before = enemyPlanets[0].defenseRating
    const result = runFactionPulse(tick, enemyPlanets, {
      minerals: 200,
      energy: 100,
      food: 50,
      credits: 80,
      alloys: 0,
    })
    const after = result.planets.find((p) => p.id === enemyPlanets[0].id)!.defenseRating
    expect(after).toBeGreaterThanOrEqual(before)
    if (result.events.length > 0) {
      expect(result.events[0].message).toMatch(/aegis|embargo|raiders|muster/i)
    }
  })
})
