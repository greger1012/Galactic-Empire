import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { createInitialState } from '../game/initialState'
import { useGameStore } from '../store/gameStore'
import { FleetsRosterModal } from './FleetsRosterModal'

describe('FleetsRosterModal', () => {
  beforeEach(() => {
    useGameStore.setState(createInitialState())
  })

  it('renders player fleet table with totals row', () => {
    const html = renderToStaticMarkup(
      createElement(FleetsRosterModal, {
        onClose: () => {},
        onSelectFleet: () => {},
      })
    )
    expect(html).toContain('data-testid="fleets-roster-modal"')
    expect(html).toContain('data-testid="fleets-roster-row-imperial-armada"')
    expect(html).toContain('data-testid="fleets-roster-totals-row"')
    expect(html).toContain('data-testid="fleets-roster-sort-name"')
  })
})