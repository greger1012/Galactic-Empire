import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SHIP_INFO } from '../game/constants'
import { getShipCost } from '../game/engine'
import { makeMinimalGameState, makeResources, playerPlanetWithBuildings } from '../game/testFixtures'
import { SHIPYARD_QUEUE_MAX } from '../game/shipyardQueue'
import { getTechModifiers } from '../game/research'
import { useBattleStore } from './battleStore'
import { useGameStore } from './gameStore'

function readyStore() {
  useGameStore.setState({
    ...makeMinimalGameState({
      planets: [
        playerPlanetWithBuildings([{ type: 'shipyard', level: 5 }], { id: 'home', name: 'Forge Home' }),
      ],
      resources: makeResources({
        minerals: 50_000,
        energy: 50_000,
        credits: 50_000,
        alloys: 500,
      }),
      fleet: { scout: 0, frigate: 0, destroyer: 0, carrier: 0, battleship: 0 },
    }),
    paused: false,
  })
}

describe('gameStore shipyard queue', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    })
    useBattleStore.getState().endBattle()
    readyStore()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('charges on queue and delivers the hull after build cycles', () => {
    const cost = getShipCost('scout', getTechModifiers([]))
    const beforeMinerals = useGameStore.getState().resources.minerals
    useGameStore.getState().buildShip('scout')
    const afterOrder = useGameStore.getState()
    expect(afterOrder.resources.minerals).toBe(beforeMinerals - cost.minerals)
    expect(afterOrder.fleet.scout).toBe(0)
    expect(afterOrder.shipyardBuild.current?.shipType).toBe('scout')

    useGameStore.getState().advanceTick()
    expect(useGameStore.getState().fleet.scout).toBe(1)
  })

  it('refunds a cancelled queued hull without touching the active build', () => {
    const frigateCost = getShipCost('frigate', getTechModifiers([]))
    useGameStore.getState().buildShip('scout')
    useGameStore.getState().buildShip('frigate')
    const queueId = useGameStore.getState().shipyardBuild.queue[0].id
    const mineralsBefore = useGameStore.getState().resources.minerals

    useGameStore.getState().cancelQueuedShip(queueId)
    const state = useGameStore.getState()
    expect(state.shipyardBuild.queue).toHaveLength(0)
    expect(state.resources.minerals).toBe(mineralsBefore + frigateCost.minerals)
    expect(state.shipyardBuild.current?.shipType).toBe('scout')
    expect(state.events[0].message).toMatch(/struck from the forge manifest/)
  })

  it('warns when the waiting queue is saturated', () => {
    const mods = getTechModifiers([])
    const cost = getShipCost('frigate', mods)
    useGameStore.setState({
      shipyardBuild: {
        current: {
          shipType: 'scout',
          paidCost: getShipCost('scout', mods),
          cyclesRemaining: 3,
          totalCycles: 3,
        },
        queue: Array.from({ length: SHIPYARD_QUEUE_MAX }, (_, index) => ({
          id: `fill-${index}`,
          shipType: 'frigate' as const,
          paidCost: cost,
        })),
        pendingStart: null,
      },
    })

    const mineralsBefore = useGameStore.getState().resources.minerals
    useGameStore.getState().buildShip('frigate')
    expect(useGameStore.getState().resources.minerals).toBe(mineralsBefore)
    expect(useGameStore.getState().events[0].message).toMatch(/forge queue holds/)
  })

  it('logs when a queued hull begins and finishes assembly', () => {
    useGameStore.getState().buildShip('scout')
    useGameStore.getState().buildShip('frigate')

    useGameStore.getState().advanceTick()
    let messages = useGameStore.getState().events.map((e) => e.message)
    expect(messages.some((m) => m.includes('joins the Iron Suns armada'))).toBe(true)

    useGameStore.getState().advanceTick()
    messages = useGameStore.getState().events.map((e) => e.message)
    expect(messages.some((m) => m.includes('assembly has begun'))).toBe(true)

    for (let i = 0; i < SHIP_INFO.frigate.buildTime; i++) {
      useGameStore.getState().advanceTick()
    }
    expect(useGameStore.getState().fleet.frigate).toBe(1)
  })
})