import { scrollBehaviorForUser } from '../a11y/prefersReducedMotion'

export const GAME_PANEL_SHORTCUTS = [
  { digit: '1', label: 'Mandate briefing', selector: '[data-tutorial-id="mandate-guide"]' },
  { digit: '2', label: 'Throne mandate', selector: '[data-tutorial-id="galactic-mandate"]' },
  { digit: '3', label: 'Imperial chronicles', selector: '#chronicle-panel' },
  { digit: '4', label: 'Stellar cartograph', selector: '[data-tutorial-id="galaxy-panel"]' },
  { digit: '5', label: 'Rival mandate board', selector: '[data-tutorial-id="rival-mandate-board"]' },
  { digit: '6', label: 'Event chronicle', selector: '[data-tutorial-id="event-log"]' },
  { digit: '7', label: 'Selected world', selector: '[data-tutorial-id="planet-panel"]' },
  { digit: '8', label: 'Voidfleet armada', selector: '.fleet-panel' },
  { digit: '9', label: 'Noospheric research', selector: '.research-panel' },
] as const

export const MAP_VIEW_SHORTCUTS = [
  { key: 'G', label: 'Galactic chart view' },
  { key: 'S', label: 'Star system view' },
  { key: 'F', label: 'Fit map to viewport' },
] as const

export const GENERAL_SHORTCUTS = [
  { key: 'P', label: 'Pause / resume mandate clock' },
  { key: 'W', label: 'Empire worlds roster' },
  { key: 'R', label: 'Empire fleets roster' },
] as const

export const QUICK_JUMP_SHORTCUTS = [
  { keys: 'Ctrl+K', label: 'Open quick jump palette' },
  { keys: '/', label: 'Open quick jump palette' },
] as const

export type KeyboardShortcutAction =
  | { type: 'open-help' }
  | { type: 'close-help' }
  | { type: 'focus-panel'; digit: string }
  | { type: 'toggle-pause' }
  | { type: 'open-worlds-roster' }
  | { type: 'open-fleets-roster' }
  | { type: 'ignore' }

export function isEditableShortcutTarget(target: EventTarget | null): boolean {
  if (target == null || typeof target !== 'object') return false
  const element = target as { tagName?: string; isContentEditable?: boolean }
  if (typeof element.tagName !== 'string') return false
  const tag = element.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || Boolean(element.isContentEditable)
}

export function isModalShortcutContextActive(): boolean {
  if (typeof document === 'undefined') return false
  return (
    document.querySelector('.confirm-dialog-layer') != null ||
    document.querySelector('.keyboard-shortcuts-layer') != null ||
    document.querySelector('.tutorial-overlay') != null ||
    document.querySelector('.battle-overlay') != null ||
    document.querySelector('.worlds-roster-layer') != null ||
    document.querySelector('.fleets-roster-layer') != null ||
    document.querySelector('.imperial-ledger-layer') != null ||
    document.querySelector('.battle-reports-layer') != null ||
    document.querySelector('.quick-jump-layer') != null
  )
}

export function shouldOpenQuickJumpFromKeyboardEvent(
  event: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>
): boolean {
  if (event.altKey || event.shiftKey) return false
  if (event.key === '/' && !event.metaKey && !event.ctrlKey) return true
  if ((event.key === 'k' || event.key === 'K') && (event.metaKey || event.ctrlKey)) return true
  return false
}

export function resolveKeyboardShortcutKey(key: string, helpOpen: boolean): KeyboardShortcutAction {
  if (helpOpen) {
    if (key === 'Escape') return { type: 'close-help' }
    return { type: 'ignore' }
  }

  if (key === '?') return { type: 'open-help' }

  if (key === 'p' || key === 'P') return { type: 'toggle-pause' }

  if (key === 'w' || key === 'W') return { type: 'open-worlds-roster' }

  if (key === 'r' || key === 'R') return { type: 'open-fleets-roster' }

  const panel = GAME_PANEL_SHORTCUTS.find((entry) => entry.digit === key)
  if (panel) return { type: 'focus-panel', digit: panel.digit }

  return { type: 'ignore' }
}

export function scrollToPanelShortcut(digit: string): boolean {
  const panel = GAME_PANEL_SHORTCUTS.find((entry) => entry.digit === digit)
  if (!panel) return false
  const element = document.querySelector(panel.selector)
  if (!(element instanceof HTMLElement)) return false
  element.scrollIntoView({ behavior: scrollBehaviorForUser(), block: 'start' })
  return true
}