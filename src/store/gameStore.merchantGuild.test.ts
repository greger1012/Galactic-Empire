import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createDefaultTradePriceIndices } from '../game/tradeExchange'
import { useGameStore } from './gameStore'
import { makeMinimalGameState, makeResources } from '../game/testFixtures'

describe('gameStore merchant guild', () => {
  beforeEach(() => {
    vi.spyOn(Math, 'random').mockReturnValue(0.42)
    useGameStore.setState({
      ...makeMinimalGameState(),
      resources: makeResources({ minerals: 200, credits: 100 }),
      merchantGuild: {
        offers: [
          {
            id: 'store-offer',
            resource: 'minerals',
            quantity: 40,
            deadlineCycles: 6,
            rewardKind: 'credits',
            rewardAmount: 120,
            depositCredits: 10,
          },
        ],
        active: [],
        cyclesUntilRefresh: 5,
      },
      tradePriceIndices: createDefaultTradePriceIndices(),
    })
  })

  it('accepts a charter and deducts the deposit', () => {
    useGameStore.getState().acceptGuildContract('store-offer')
    const state = useGameStore.getState()
    expect(state.merchantGuild.active).toHaveLength(1)
    expect(state.resources.credits).toBe(90)
    expect(state.events[0].message).toMatch(/charter sealed/i)
  })

  it('delivers cargo and credits the reward', () => {
    useGameStore.getState().acceptGuildContract('store-offer')
    useGameStore.getState().deliverGuildContract('store-offer')
    const state = useGameStore.getState()
    expect(state.merchantGuild.active).toHaveLength(0)
    expect(state.resources.minerals).toBe(160)
    expect(state.resources.credits).toBe(210)
  })

  it('rejects accepting without deposit credits', () => {
    useGameStore.setState({
      resources: makeResources({ credits: 5, minerals: 200 }),
    })
    useGameStore.getState().acceptGuildContract('store-offer')
    const state = useGameStore.getState()
    expect(state.merchantGuild.active).toHaveLength(0)
    expect(state.resources.credits).toBe(5)
    expect(state.events[0].message).toMatch(/Insufficient sovereign-marks/i)
  })

  it('rejects a third charter when two are already active', () => {
    const secondOffer = {
      id: 'store-offer-2',
      resource: 'food' as const,
      quantity: 30,
      deadlineCycles: 5,
      rewardKind: 'credits' as const,
      rewardAmount: 80,
      depositCredits: 5,
    }
    useGameStore.setState({
      resources: makeResources({ credits: 200, minerals: 200, food: 200 }),
      merchantGuild: {
        offers: [
          {
            id: 'store-offer',
            resource: 'minerals',
            quantity: 40,
            deadlineCycles: 6,
            rewardKind: 'credits',
            rewardAmount: 120,
            depositCredits: 10,
          },
          secondOffer,
        ],
        active: [
          {
            id: 'active-a',
            resource: 'energy',
            quantity: 20,
            deadlineCycles: 4,
            rewardKind: 'credits',
            rewardAmount: 50,
            depositCredits: 4,
            cyclesRemaining: 2,
          },
          {
            id: 'active-b',
            resource: 'alloys',
            quantity: 10,
            deadlineCycles: 4,
            rewardKind: 'credits',
            rewardAmount: 60,
            depositCredits: 4,
            cyclesRemaining: 2,
          },
        ],
        cyclesUntilRefresh: 5,
      },
    })
    useGameStore.getState().acceptGuildContract('store-offer')
    const state = useGameStore.getState()
    expect(state.merchantGuild.active).toHaveLength(2)
    expect(state.events[0].message).toMatch(/limit reached/i)
  })

  it('warns when accepting a listing that already refreshed away', () => {
    useGameStore.getState().acceptGuildContract('missing-offer')
    expect(useGameStore.getState().events[0].message).toMatch(/no longer on the board/i)
  })

  it('charges the deposit only once when accept is invoked twice', () => {
    const store = useGameStore.getState()
    store.acceptGuildContract('store-offer')
    store.acceptGuildContract('store-offer')
    const state = useGameStore.getState()
    expect(state.merchantGuild.active).toHaveLength(1)
    expect(state.resources.credits).toBe(90)
  })

  it('pays the reward only once when deliver is invoked twice', () => {
    useGameStore.getState().acceptGuildContract('store-offer')
    const store = useGameStore.getState()
    store.deliverGuildContract('store-offer')
    store.deliverGuildContract('store-offer')
    const state = useGameStore.getState()
    expect(state.resources.minerals).toBe(160)
    expect(state.resources.credits).toBe(210)
  })

  it('delivers with exactly enough stockpile', () => {
    useGameStore.setState({
      resources: makeResources({ minerals: 40, credits: 100 }),
    })
    useGameStore.getState().acceptGuildContract('store-offer')
    useGameStore.getState().deliverGuildContract('store-offer')
    expect(useGameStore.getState().resources.minerals).toBe(0)
  })

  it('blocks delivery one unit short', () => {
    useGameStore.setState({
      resources: makeResources({ minerals: 39, credits: 100 }),
    })
    useGameStore.getState().acceptGuildContract('store-offer')
    useGameStore.getState().deliverGuildContract('store-offer')
    const state = useGameStore.getState()
    expect(state.merchantGuild.active).toHaveLength(1)
    expect(state.events[0].message).toMatch(/Need 1 more/i)
  })
})