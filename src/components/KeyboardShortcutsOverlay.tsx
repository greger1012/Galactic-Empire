import { useEffect, useId, useRef } from 'react'
import {
  GAME_PANEL_SHORTCUTS,
  GENERAL_SHORTCUTS,
  MAP_VIEW_SHORTCUTS,
  QUICK_JUMP_SHORTCUTS,
} from '../keyboard/keyboardShortcuts'

export interface KeyboardShortcutsOverlayProps {
  onClose: () => void
}

export function KeyboardShortcutsOverlay({ onClose }: KeyboardShortcutsOverlayProps) {
  const titleId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)
  const restoreFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    restoreFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    closeRef.current?.focus()
    return () => {
      restoreFocusRef.current?.focus()
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onClose()
        return
      }
      event.stopPropagation()
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [onClose])

  return (
    <div
      className="confirm-dialog-layer keyboard-shortcuts-layer"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="keyboard-shortcuts-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="confirm-dialog-card panel keyboard-shortcuts-card">
        <h3 id={titleId}>Keyboard shortcuts</h3>
        <p className="confirm-dialog-message">
          Shortcuts are inactive while typing, during tutorials, combat, or other dialogs.
        </p>
        <section className="keyboard-shortcuts-section" aria-label="Jump to panels">
          <h4>Jump to panels</h4>
          <ul className="keyboard-shortcuts-list">
            {GAME_PANEL_SHORTCUTS.map((entry) => (
              <li key={entry.digit}>
                <kbd>{entry.digit}</kbd>
                <span>{entry.label}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="keyboard-shortcuts-section" aria-label="Stellar cartograph">
          <h4>Stellar cartograph</h4>
          <ul className="keyboard-shortcuts-list">
            {MAP_VIEW_SHORTCUTS.map((entry) => (
              <li key={entry.key}>
                <kbd>{entry.key}</kbd>
                <span>{entry.label}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="keyboard-shortcuts-section" aria-label="Quick jump">
          <h4>Quick jump</h4>
          <ul className="keyboard-shortcuts-list">
            {QUICK_JUMP_SHORTCUTS.map((entry) => (
              <li key={entry.keys}>
                <kbd>{entry.keys}</kbd>
                <span>{entry.label}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="keyboard-shortcuts-section" aria-label="General">
          <h4>General</h4>
          <ul className="keyboard-shortcuts-list">
            {GENERAL_SHORTCUTS.map((entry) => (
              <li key={entry.key}>
                <kbd>{entry.key}</kbd>
                <span>{entry.label}</span>
              </li>
            ))}
            <li>
              <kbd>?</kbd>
              <span>Open this shortcuts reference</span>
            </li>
            <li>
              <kbd>Esc</kbd>
              <span>Close dialogs and tooltips</span>
            </li>
          </ul>
        </section>
        <div className="confirm-dialog-actions">
          <button ref={closeRef} type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}