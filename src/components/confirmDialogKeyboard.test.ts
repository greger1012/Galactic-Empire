import { describe, expect, it } from 'vitest'
import { resolveConfirmDialogKey } from './confirmDialogKeyboard'

describe('resolveConfirmDialogKey', () => {
  it('cancels on Escape', () => {
    expect(resolveConfirmDialogKey('Escape')).toBe('cancel')
  })

  it('does not treat Enter as global confirm', () => {
    expect(resolveConfirmDialogKey('Enter')).toBe('ignore')
  })

  it('ignores other keys', () => {
    expect(resolveConfirmDialogKey('Tab')).toBe('ignore')
    expect(resolveConfirmDialogKey(' ')).toBe('ignore')
  })
})