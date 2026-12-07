import { describe, expect, it } from 'vitest'
import { createInitialState } from './initialState'
import {
  buildQuickJumpCatalog,
  quickJumpMatchRank,
  rankQuickJumpItems,
  type QuickJumpItem,
} from './quickJump'
import { FOUNDING_SYSTEM_ID } from './starSystems'

describe('buildQuickJumpCatalog', () => {
  it('lists charted worlds and systems but not uncharted neighbors', () => {
    const state = createInitialState()
    const items = buildQuickJumpCatalog({
      planets: state.planets,
      starSystems: state.starSystems,
    })

    expect(items.some((item) => item.id === 'planet-terra-prime')).toBe(true)
    expect(items.some((item) => item.id === `system-${FOUNDING_SYSTEM_ID}`)).toBe(true)
    expect(items.some((item) => item.id === 'action-imperial-ledger')).toBe(true)
    expect(items.some((item) => item.id.startsWith('system-cyan-gate'))).toBe(false)

    const rivalWorld = items.find((item) => item.kind === 'planet' && item.tag === 'rival')
    expect(rivalWorld).toBeDefined()
    const ownedWorld = items.find((item) => item.id === 'planet-terra-prime')
    expect(ownedWorld?.tag).toBe('owned')
  })

  it('hides worlds in systems that are not charted yet', () => {
    const state = createInitialState()
    const hiddenSystemId = 'cyan-gate'
    const hiddenPlanet = {
    ...state.planets[0],
    id: 'hidden-colony',
    name: 'Hidden Reach',
    systemId: hiddenSystemId,
  }
    const items = buildQuickJumpCatalog({
      planets: [...state.planets, hiddenPlanet],
      starSystems: state.starSystems,
    })
    expect(items.some((item) => item.id === 'planet-hidden-colony')).toBe(false)
  })
})

describe('rankQuickJumpItems', () => {
  const catalog = buildQuickJumpCatalog({
    planets: createInitialState().planets,
    starSystems: createInitialState().starSystems,
  })

  it('prefix-matches rank above substring matches', () => {
    const items: QuickJumpItem[] = [
      {
        id: 'prefix',
        kind: 'action',
        label: 'Alpha relay',
        searchLabel: 'Alpha relay',
        searchAliases: [],
        action: { type: 'open-shortcuts-help' },
      },
      {
        id: 'substring',
        kind: 'action',
        label: 'Gantry deck',
        searchLabel: 'Gantry deck',
        searchAliases: ['orbital alpha corridor'],
        action: { type: 'open-shortcuts-help' },
      },
    ]

    expect(quickJumpMatchRank(items[0], 'alpha')).toBe(0)
    expect(quickJumpMatchRank(items[1], 'alpha')).toBe(3)

    expect(rankQuickJumpItems(items, 'alpha').map((item) => item.id)).toEqual(['prefix', 'substring'])
  })

  it('returns empty when nothing matches', () => {
    expect(rankQuickJumpItems(catalog, 'zzzz-not-in-game')).toHaveLength(0)
  })

  it('returns full catalog for blank query', () => {
    expect(rankQuickJumpItems(catalog, '   ')).toHaveLength(catalog.length)
  })

  it('orders helios corridor before helios prime for a shared prefix', () => {
    const ranked = rankQuickJumpItems(catalog, 'heli')
    const ids = ranked.map((item) => item.id)
    const systemIdx = ids.indexOf(`system-${FOUNDING_SYSTEM_ID}`)
    const primeIdx = ids.indexOf('planet-terra-prime')
    expect(systemIdx).toBeGreaterThanOrEqual(0)
    expect(primeIdx).toBe(systemIdx + 1)
  })
})