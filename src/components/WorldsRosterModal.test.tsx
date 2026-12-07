import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { createInitialState } from '../game/initialState'
import { useGameStore } from '../store/gameStore'
import { WorldsRosterModal } from './WorldsRosterModal'

describe('WorldsRosterModal', () => {
  beforeEach(() => {
    useGameStore.setState(createInitialState())
  })

  it('renders player worlds table with totals row', () => {
    const html = renderToStaticMarkup(
      createElement(WorldsRosterModal, {
        onClose: () => {},
        onSelectPlanet: () => {},
      })
    )
    expect(html).toContain('data-testid="worlds-roster-modal"')
    expect(html).toContain('data-testid="worlds-roster-row-terra-prime"')
    expect(html).toContain('data-testid="worlds-roster-totals-row"')
    expect(html).toContain('data-testid="worlds-roster-filter"')
    expect(html).toContain('data-testid="worlds-roster-sort-name"')
  })
})