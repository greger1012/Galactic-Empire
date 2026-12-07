import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { makeResources } from '../game/testFixtures'
import { MerchantGuildPanel } from './MerchantGuildPanel'

vi.mock('../store/gameStore', () => {
  const resources = makeResources({ minerals: 10, energy: 50, food: 100, credits: 5, alloys: 0 })
  const state = {
    resources,
    strategicReserveFloors: {
      minerals: 0,
      energy: 0,
      food: 80,
      credits: 0,
      alloys: 0,
    },
    merchantGuild: {
      offers: [
        {
          id: 'panel-offer',
          resource: 'minerals',
          quantity: 50,
          deadlineCycles: 6,
          rewardKind: 'credits',
          rewardAmount: 100,
          depositCredits: 8,
        },
      ],
      active: [
        {
          id: 'panel-active',
          resource: 'food',
          quantity: 40,
          deadlineCycles: 5,
          rewardKind: 'credits',
          rewardAmount: 90,
          depositCredits: 6,
          cyclesRemaining: 3,
        },
      ],
      cyclesUntilRefresh: 4,
    },
  }
  return {
    useGameStore: (selector: (s: typeof state) => unknown) => selector(state),
  }
})

describe('MerchantGuildPanel accessibility', () => {
  it('disables actions with hints and avoids live regions on refresh countdown', () => {
    const html = renderToStaticMarkup(createElement(MerchantGuildPanel))

    expect(html).toContain('data-testid="merchant-guild-panel"')
    expect(html).toContain('disabled')
    expect(html).toContain('merchant-guild-hint')
    expect(html).toMatch(/aria-live="off"/)
    expect(html).not.toMatch(/merchant-guild-refresh[^>]*role="status"/)
    expect(html).toMatch(/guild-countdown-panel-active[^>]*aria-label="3 mandate cycles remaining"/)
    expect(html).toMatch(/below reserve/i)
  })
})