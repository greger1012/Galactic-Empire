import { describe, expect, it } from 'vitest'
import { getFleetCommissionAdvisory } from './fleetAdvisory'
import { getShipCost } from './engine'
import { createInitialState } from './initialState'
import { getTechModifiers } from './research'
import { enqueueShipyardOrder } from './shipyardQueue'
import { makeFleet, makeMinimalGameState, makeResources } from './testFixtures'

describe('fleet commission advisory copy', () => {
  it('mentions forge assembly when advising commissions and a hull is on the slips', () => {
    const initial = createInitialState()
    const cost = getShipCost('frigate', getTechModifiers([]))
    const shipyardBuild = enqueueShipyardOrder(initial.shipyardBuild, 'frigate', cost)
    const state = makeMinimalGameState({
      selectedPlanetId: 'kryll-prime',
      shipyardBuild,
      resources: makeResources({
        minerals: 10_000,
        energy: 10_000,
        food: 10_000,
        credits: 10_000,
      }),
    })
    const mods = getTechModifiers([])
    const advisory = getFleetCommissionAdvisory(
      state,
      makeFleet({ scout: 2 }),
      state.resources,
      mods
    )
    expect(advisory.hasTarget).toBe(true)
    expect(advisory.hints.length).toBeGreaterThan(0)
    expect(advisory.assemblyNote).toMatch(/Void Forge assembly/i)
    expect(advisory.assemblyNote).toMatch(/slips/i)
    expect(advisory.assemblyNote).toMatch(/ETA|cycles/i)
  })

  it('omits assembly note when the slips are idle', () => {
    const state = makeMinimalGameState({
      selectedPlanetId: 'kryll-prime',
      resources: makeResources({
        minerals: 10_000,
        energy: 10_000,
        food: 10_000,
        credits: 10_000,
      }),
    })
    const mods = getTechModifiers([])
    const advisory = getFleetCommissionAdvisory(
      state,
      makeFleet({ scout: 2 }),
      state.resources,
      mods
    )
    expect(advisory.assemblyNote).toBeUndefined()
  })
})