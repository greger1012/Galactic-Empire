import { describe, expect, it } from 'vitest'
import {
  FOUNDING_SYSTEM_ID,
  chartAdjacentStarSystems,
  countEnemiesInSystem,
  createInitialStarSystems,
  getAdjacentSystemIds,
  planetsInSystem,
  populateChartedSystem,
} from './starSystems'
import { makeEnemySibling, makePlanet } from './testFixtures'

describe('starSystems combat helpers', () => {
  it('counts only enemy worlds within a system', () => {
    const planets = [
      makePlanet({ id: 'home', owner: 'player', systemId: FOUNDING_SYSTEM_ID }),
      makeEnemySibling('e1', 'kryll', 20),
      makeEnemySibling('e2', 'kryll', 20),
      makePlanet({ id: 'off-system', owner: 'enemy', systemId: 'cyan-gate' }),
    ]
    expect(countEnemiesInSystem(planets, FOUNDING_SYSTEM_ID)).toBe(2)
    expect(countEnemiesInSystem(planets, 'cyan-gate')).toBe(1)
  })

  it('defaults missing systemId to founding when listing worlds', () => {
    const planets = [
      makePlanet({ id: 'legacy', owner: 'player' }),
      makePlanet({ id: 'outer', owner: 'enemy', systemId: 'cyan-gate' }),
    ]
    expect(planetsInSystem(planets, FOUNDING_SYSTEM_ID).map((p) => p.id)).toEqual(['legacy'])
  })

  it('exposes hyperlane adjacency for the founding corridor', () => {
    const neighbors = getAdjacentSystemIds(FOUNDING_SYSTEM_ID)
    expect(neighbors).toContain('cyan-gate')
    expect(neighbors).toContain('sable-rift')
    expect(neighbors.length).toBe(5)
  })

  it('charts uncharted neighbors when a system is fully secured', () => {
    const starSystems = createInitialStarSystems()
    const planets = [makePlanet({ id: 'throne', owner: 'player', systemId: FOUNDING_SYSTEM_ID })]
    const result = chartAdjacentStarSystems(FOUNDING_SYSTEM_ID, starSystems, planets)

    const chartedCount = result.starSystems.filter((s) => s.charted).length
    expect(chartedCount).toBeGreaterThan(1)
    expect(result.events.length).toBeGreaterThan(0)
    expect(result.events[0].message).toMatch(/cartographers fix/)
  })

  it('does not duplicate worlds when repopulating an already charted system', () => {
    const starSystems = createInitialStarSystems().map((s) =>
      s.id === 'cyan-gate' ? { ...s, charted: true } : s
    )
    const existing = makeEnemySibling('cyan-1', 'kryll', 25)
    existing.systemId = 'cyan-gate'
    const planets = [existing]
    const before = planets.length
    const populated = populateChartedSystem('cyan-gate', starSystems, planets)
    expect(populated.planets.length).toBe(before)
  })
})