import { describe, expect, it } from 'vitest'
import { getShipCost } from './engine'
import { createInitialState } from './initialState'
import { getMandateSteps } from './mandateGuide'
import { getTechModifiers } from './research'
import { enqueueShipyardOrder } from './shipyardQueue'
import { makeMinimalGameState, makeResources, playerPlanetWithBuildings } from './testFixtures'

function commissionShipStep(state: ReturnType<typeof createInitialState>) {
  return getMandateSteps(state).find((s) => s.id === 'commissionShip')
}

describe('mandate guide commissionShip step', () => {
  it('is not done on a fresh mandate', () => {
    const step = commissionShipStep(createInitialState())
    expect(step?.done).toBe(false)
    expect(step?.hint).toMatch(/queue/i)
    expect(step?.hint).toMatch(/cycle/i)
  })

  it('is done when the fleet grew past starting scouts', () => {
    const state = makeMinimalGameState({
      fleet: { ...createInitialState().fleet, scout: 3 },
    })
    expect(commissionShipStep(state)?.done).toBe(true)
  })

  it('is done when a hull is ordered but not yet in the armada', () => {
    const initial = createInitialState()
    const cost = getShipCost('frigate', getTechModifiers([]))
    const shipyardBuild = enqueueShipyardOrder(initial.shipyardBuild, 'frigate', cost)
    const state = makeMinimalGameState({
      planets: [
        playerPlanetWithBuildings([{ type: 'shipyard', level: 1 }], { id: 'terra-prime' }),
        ...initial.planets.filter((p) => p.owner === 'enemy'),
      ],
      fleet: initial.fleet,
      shipyardBuild,
    })
    expect(state.fleet.scout).toBe(2)
    expect(state.fleet.frigate).toBe(0)
    expect(commissionShipStep(state)?.done).toBe(true)
  })

  it('is done when a hull waits in the forge queue', () => {
    const initial = createInitialState()
    const scoutCost = getShipCost('scout', getTechModifiers([]))
    const frigateCost = getShipCost('frigate', getTechModifiers([]))
    let build = enqueueShipyardOrder(initial.shipyardBuild, 'scout', scoutCost)
    build = enqueueShipyardOrder(build, 'frigate', frigateCost)
    const state = makeMinimalGameState({
      shipyardBuild: build,
      resources: makeResources({ minerals: 10_000, energy: 10_000, credits: 10_000 }),
    })
    expect(commissionShipStep(state)?.done).toBe(true)
  })
})