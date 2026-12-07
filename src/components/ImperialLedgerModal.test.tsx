import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { createInitialState } from '../game/initialState'
import { useGameStore } from '../store/gameStore'
import { ImperialLedgerModal } from './ImperialLedgerModal'

describe('ImperialLedgerModal', () => {
  beforeEach(() => {
    useGameStore.setState(createInitialState())
  })

  it('renders strategic reserve floor controls', () => {
    const html = renderToStaticMarkup(
      createElement(ImperialLedgerModal, { onClose: () => {} })
    )
    expect(html).toContain('data-testid="imperial-ledger-reserves"')
    expect(html).toContain('data-testid="imperial-ledger-reserve-minerals"')
    expect(html).toContain('Strategic reserves')
  })

  it('renders resource flows section', () => {
    const html = renderToStaticMarkup(
      createElement(ImperialLedgerModal, { onClose: () => {} })
    )
    expect(html).toContain('data-testid="imperial-ledger-resource-flows"')
    expect(html).toContain('Resource flows')
    expect(html).toContain('data-testid="imperial-ledger-resource-flows-minerals"')
  })
})