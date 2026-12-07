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
})