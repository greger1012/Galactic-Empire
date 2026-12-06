import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createInitialState } from '../game/initialState'
import {
  createEmptyLedgerHistory,
  recordLedgerHistorySample,
} from '../game/ledgerHistory'
import { ImperialLedgerHistorySection } from './ImperialLedgerHistorySection'

describe('ImperialLedgerHistorySection', () => {
  it('renders the empty state before any cycles complete', () => {
    const html = renderToStaticMarkup(
      <ImperialLedgerHistorySection history={createEmptyLedgerHistory()} />
    )
    expect(html).toContain('data-testid="imperial-ledger-history"')
    expect(html).toContain('imperial-ledger-history-empty')
    expect(html).toContain('No completed cycles yet')
  })

  it('renders resource and morale charts after samples exist', () => {
    const history = recordLedgerHistorySample(createEmptyLedgerHistory(), {
      resources: createInitialState().resources,
      planets: createInitialState().planets,
      warWeariness: 5,
    })
    const html = renderToStaticMarkup(<ImperialLedgerHistorySection history={history} />)
    expect(html).toContain('imperial-ledger-history-minerals')
    expect(html).toContain('imperial-ledger-history-contentment')
    expect(html).toContain('imperial-ledger-history-weariness')
    expect(html).toContain('role="img"')
    expect(html).toContain('Window Δ')
  })
})