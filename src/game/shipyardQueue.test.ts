import { beforeEach, describe, expect, it } from 'vitest'
import { SHIP_INFO } from './constants'
import { getShipCost } from './engine'
import { createInitialState } from './initialState'
import {
  SAVE_FILE_VERSION,
  buildMandateSaveFile,
  mergePersistedSave,
  parseMandateSaveJson,
} from './saveFile'
import {
  DEFAULT_SHIPYARD_BUILD,
  SHIPYARD_QUEUE_MAX,
  addResources,
  cancelQueuedShipyardOrder,
  enqueueShipyardOrder,
  getShipyardEnqueueBlockReason,
  normalizeShipyardBuild,
  formatShipyardAssemblyAdvisory,
  hasShipyardOrders,
  resetShipyardOrderIdsForTests,
  tickShipyardBuild,
} from './shipyardQueue'
import { makeMinimalGameState, makeResources, playerPlanetWithBuildings } from './testFixtures'
import { getTechModifiers } from './research'

describe('shipyard queue enqueue', () => {
  beforeEach(() => {
    resetShipyardOrderIdsForTests()
  })

  const yardPlanets = [playerPlanetWithBuildings([{ type: 'shipyard', level: 5 }])]

  it('charges cost into the order and starts the first hull on the slips', () => {
    const cost = getShipCost('scout', getTechModifiers([]))
    const build = enqueueShipyardOrder(DEFAULT_SHIPYARD_BUILD, 'scout', cost)
    expect(build.current?.shipType).toBe('scout')
    expect(build.current?.cyclesRemaining).toBe(SHIP_INFO.scout.buildTime)
    expect(build.queue).toHaveLength(0)
  })

  it('rejects enqueue when the waiting queue is full', () => {
    let build = DEFAULT_SHIPYARD_BUILD
    const cost = getShipCost('frigate', getTechModifiers([]))
    build = {
      current: {
        shipType: 'scout',
        paidCost: cost,
        cyclesRemaining: 1,
        totalCycles: 1,
      },
      queue: [],
      pendingStart: null,
    }
    for (let i = 0; i < SHIPYARD_QUEUE_MAX; i++) {
      build = enqueueShipyardOrder(build, 'frigate', cost)
    }
    expect(build.queue).toHaveLength(SHIPYARD_QUEUE_MAX)
    const block = getShipyardEnqueueBlockReason(
      yardPlanets,
      makeResources({ minerals: 50_000, energy: 50_000, credits: 50_000 }),
      build,
      'frigate',
      []
    )
    expect(block).toBe('queue_full')
  })

  it('blocks unaffordable and tier-gated orders at queue time', () => {
    const tier4 = [playerPlanetWithBuildings([{ type: 'shipyard', level: 4 }])]
    const poor = makeResources()
    expect(
      getShipyardEnqueueBlockReason(tier4, poor, DEFAULT_SHIPYARD_BUILD, 'battleship', [])
    ).toBe('tier')
    expect(
      getShipyardEnqueueBlockReason(yardPlanets, poor, DEFAULT_SHIPYARD_BUILD, 'destroyer', [])
    ).toBe('unaffordable')
  })
})

describe('shipyard queue advancement', () => {
  beforeEach(() => {
    resetShipyardOrderIdsForTests()
  })

  it('completes builds and auto-starts queued hulls on the following cycle', () => {
    const scoutCost = getShipCost('scout', getTechModifiers([]))
    const frigateCost = getShipCost('frigate', getTechModifiers([]))
    let build = enqueueShipyardOrder(DEFAULT_SHIPYARD_BUILD, 'scout', scoutCost)
    build = enqueueShipyardOrder(build, 'frigate', frigateCost)
    let fleet = { scout: 0, frigate: 0, destroyer: 0, carrier: 0, battleship: 0 }

    const firstTick = tickShipyardBuild(build, fleet)
    expect(firstTick.fleet.scout).toBe(1)
    expect(firstTick.build.current).toBeNull()
    expect(firstTick.build.pendingStart?.shipType).toBe('frigate')

    const secondTick = tickShipyardBuild(firstTick.build, firstTick.fleet)
    expect(secondTick.build.current?.shipType).toBe('frigate')
    expect(secondTick.events.some((e) => e.message.includes('assembly has begun'))).toBe(true)

    for (let i = 0; i < SHIP_INFO.frigate.buildTime; i++) {
      const tick = tickShipyardBuild(secondTick.build, secondTick.fleet)
      secondTick.build = tick.build
      secondTick.fleet = tick.fleet
    }
    expect(secondTick.fleet.frigate).toBe(1)
  })
})

describe('shipyard queue cancel refund', () => {
  beforeEach(() => {
    resetShipyardOrderIdsForTests()
  })

  it('refunds the exact paid cost for a queued order', () => {
    const scoutCost = getShipCost('scout', getTechModifiers([]))
    const frigateCost = getShipCost('frigate', getTechModifiers([]))
    let build = enqueueShipyardOrder(DEFAULT_SHIPYARD_BUILD, 'scout', scoutCost)
    build = enqueueShipyardOrder(build, 'frigate', frigateCost)
    const orderId = build.queue[0].id
    const { build: next, cancelled } = cancelQueuedShipyardOrder(build, orderId)
    expect(cancelled?.paidCost).toEqual(frigateCost)
    expect(next.queue).toHaveLength(0)
    const resources = makeResources({ minerals: 10 })
    expect(addResources(resources, frigateCost).minerals).toBe(10 + frigateCost.minerals)
  })
})

describe('shipyard queue saves', () => {
  it('defaults missing forge queue state when loading older saves', () => {
    const merged = mergePersistedSave({ tickCount: 5 } as never, createInitialState())
    expect(merged.shipyardBuild).toEqual(DEFAULT_SHIPYARD_BUILD)
  })

  it('round-trips active builds and queued orders at save version 5', () => {
    const scoutCost = getShipCost('scout', getTechModifiers([]))
    const state = makeMinimalGameState({
      shipyardBuild: {
        current: {
          shipType: 'scout',
          paidCost: scoutCost,
          cyclesRemaining: 1,
          totalCycles: 1,
        },
        queue: [
          {
            id: 'sq-test',
            shipType: 'frigate',
            paidCost: getShipCost('frigate', getTechModifiers([])),
          },
        ],
        pendingStart: null,
      },
    })

    const file = buildMandateSaveFile(state)
    expect(file.version).toBe(SAVE_FILE_VERSION)

    const parsed = parseMandateSaveJson(JSON.stringify(file))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return

    const merged = mergePersistedSave(parsed.file.state, createInitialState())
    expect(merged.shipyardBuild).toEqual(state.shipyardBuild)
  })

  it('normalizes malformed queue payloads to empty slips', () => {
    expect(normalizeShipyardBuild(null)).toEqual(DEFAULT_SHIPYARD_BUILD)
    expect(normalizeShipyardBuild({ queue: [{ id: 'x', shipType: 'nope' }] }).queue).toHaveLength(0)
  })
})

describe('shipyard assembly advisory helpers', () => {
  beforeEach(() => {
    resetShipyardOrderIdsForTests()
  })

  it('detects idle vs active forge orders', () => {
    expect(hasShipyardOrders(DEFAULT_SHIPYARD_BUILD)).toBe(false)
    const cost = getShipCost('scout', getTechModifiers([]))
    const build = enqueueShipyardOrder(DEFAULT_SHIPYARD_BUILD, 'scout', cost)
    expect(hasShipyardOrders(build)).toBe(true)
  })

  it('formats ETAs for slips and queued keels', () => {
    const scoutCost = getShipCost('scout', getTechModifiers([]))
    const frigateCost = getShipCost('frigate', getTechModifiers([]))
    let build = enqueueShipyardOrder(DEFAULT_SHIPYARD_BUILD, 'scout', scoutCost)
    build = enqueueShipyardOrder(build, 'frigate', frigateCost)
    const note = formatShipyardAssemblyAdvisory(build)
    expect(note).toMatch(/Void Forge assembly/)
    expect(note).toMatch(/slips/)
    expect(note).toMatch(/queued.*ETA/i)
  })
})