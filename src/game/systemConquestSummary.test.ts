import { describe, expect, it } from 'vitest'
import { getSystemConquestSummary } from './systemConquestSummary'
import { FOUNDING_SYSTEM_ID, createInitialStarSystems } from './starSystems'
import { makeEnemySibling, makePlanet } from './testFixtures'
import type { GameState } from './types'
import { createInitialState } from './initialState'

function miniState(planets: GameState['planets']): GameState {
  const base = createInitialState()
  return { ...base, planets, starSystems: createInitialStarSystems() }
}

describe('system conquest summary', () => {
  it('reports fully secured when every world in a charted system is player-held', () => {
    const planets = [makePlanet({ id: 'throne', owner: 'player', systemId: FOUNDING_SYSTEM_ID })]
    const summary = getSystemConquestSummary(miniState(planets), FOUNDING_SYSTEM_ID)
    expect(summary?.fullySecured).toBe(true)
    expect(summary?.contestedWorlds).toBe(0)
    expect(summary?.throneWorlds).toBe(1)
  })

  it('lists contested worlds and milestone text while enemies remain', () => {
    const planets = [
      makePlanet({ id: 'throne', owner: 'player', systemId: FOUNDING_SYSTEM_ID }),
      makeEnemySibling('e1', 'kryll', 22),
      makeEnemySibling('e2', 'vorath', 18),
    ]
    const summary = getSystemConquestSummary(miniState(planets), FOUNDING_SYSTEM_ID)
    expect(summary?.fullySecured).toBe(false)
    expect(summary?.contestedWorlds).toBe(2)
    expect(summary?.nextMilestone).toMatch(/Clear 2 contested worlds/)
  })

  it('counts pending hyperlane surveys from uncharted neighbors', () => {
    const state = miniState([
      makePlanet({ id: 'throne', owner: 'player', systemId: FOUNDING_SYSTEM_ID }),
    ])
    const summary = getSystemConquestSummary(state, FOUNDING_SYSTEM_ID)
    expect(summary?.neighborHyperlanesPending).toBeGreaterThan(0)
  })
})