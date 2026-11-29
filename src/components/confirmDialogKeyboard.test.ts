import { describe, expect, it } from 'vitest'
import { resolveConfirmDialogKey } from './confirmDialogKeyboard'

describe('resolveConfirmDialogKey', () => {
  it('cancels on Escape', () => {
    expect(resolveConfirmDialogKey('Escape')).toBe('cancel')
  })

  it('confirms on Enter', () => {
    expect(resolveConfirmDialogKey('Enter')).toBe('confirm')
  })

  it('ignores other keys', () => {
    expect(resolveConfirmDialogKey('Tab')).toBe('ignore')
    expect(resolveConfirmDialogKey(' ')).toBe('ignore')
  })
})