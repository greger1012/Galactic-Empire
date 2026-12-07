import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { createInitialState } from '../game/initialState'
import { useGameStore } from '../store/gameStore'
import { KeyboardShortcutsProvider } from './KeyboardShortcutsProvider'
import { QuickJumpPalette } from './QuickJumpPalette'

describe('QuickJumpPalette', () => {
  beforeEach(() => {
    useGameStore.setState(createInitialState())
  })

  it('renders combobox and home world option', () => {
    const html = renderToStaticMarkup(
      createElement(
        KeyboardShortcutsProvider,
        { children: createElement(QuickJumpPalette, { onClose: () => {} }) }
      )
    )
    expect(html).toContain('data-testid="quick-jump-palette"')
    expect(html).toContain('data-testid="quick-jump-input"')
    expect(html).toContain('role="combobox"')
    expect(html).toContain('data-testid="quick-jump-option-planet-terra-prime"')
    expect(html).toContain('Owned')
  })
})