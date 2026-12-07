import { describe, expect, it } from 'vitest'
import {
  GAME_PANEL_SHORTCUTS,
  isEditableShortcutTarget,
  resolveKeyboardShortcutKey,
} from './keyboardShortcuts'

describe('isEditableShortcutTarget', () => {
  it('blocks inputs, textareas, and contenteditable', () => {
    expect(isEditableShortcutTarget({ tagName: 'INPUT' } as unknown as EventTarget)).toBe(true)
    expect(isEditableShortcutTarget({ tagName: 'TEXTAREA' } as unknown as EventTarget)).toBe(true)
    expect(
      isEditableShortcutTarget({
        tagName: 'DIV',
        isContentEditable: true,
      } as unknown as EventTarget),
    ).toBe(true)
  })

  it('allows normal elements', () => {
    expect(isEditableShortcutTarget({ tagName: 'BUTTON' } as unknown as EventTarget)).toBe(false)
    expect(isEditableShortcutTarget(null)).toBe(false)
  })
})

describe('resolveKeyboardShortcutKey', () => {
  it('opens help on question mark', () => {
    expect(resolveKeyboardShortcutKey('?', false)).toEqual({ type: 'open-help' })
  })

  it('closes help on Escape when open', () => {
    expect(resolveKeyboardShortcutKey('Escape', true)).toEqual({ type: 'close-help' })
    expect(resolveKeyboardShortcutKey('1', true)).toEqual({ type: 'ignore' })
  })

  it('maps digit keys to panel focus actions', () => {
    for (const { digit } of GAME_PANEL_SHORTCUTS) {
      expect(resolveKeyboardShortcutKey(digit, false)).toEqual({
        type: 'focus-panel',
        digit,
      })
    }
  })

  it('opens worlds roster on W', () => {
    expect(resolveKeyboardShortcutKey('w', false)).toEqual({ type: 'open-worlds-roster' })
    expect(resolveKeyboardShortcutKey('W', false)).toEqual({ type: 'open-worlds-roster' })
  })

  it('opens fleets roster on R', () => {
    expect(resolveKeyboardShortcutKey('r', false)).toEqual({ type: 'open-fleets-roster' })
    expect(resolveKeyboardShortcutKey('R', false)).toEqual({ type: 'open-fleets-roster' })
  })

  it('ignores unrelated keys', () => {
    expect(resolveKeyboardShortcutKey('Enter', false)).toEqual({ type: 'ignore' })
    expect(resolveKeyboardShortcutKey('a', false)).toEqual({ type: 'ignore' })
  })

  it('toggles pause on P', () => {
    expect(resolveKeyboardShortcutKey('p', false)).toEqual({ type: 'toggle-pause' })
    expect(resolveKeyboardShortcutKey('P', false)).toEqual({ type: 'toggle-pause' })
  })
})