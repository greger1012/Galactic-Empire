import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  isEditableShortcutTarget,
  isModalShortcutContextActive,
  resolveKeyboardShortcutKey,
  scrollToPanelShortcut,
} from '../keyboard/keyboardShortcuts'
import { useBattleStore } from '../store/battleStore'
import { useGameStore } from '../store/gameStore'
import { KeyboardShortcutsOverlay } from './KeyboardShortcutsOverlay'

type KeyboardShortcutsContextValue = {
  openShortcuts: () => void
  registerWorldsRosterOpener: (opener: (() => void) | null) => void
  registerFleetsRosterOpener: (opener: (() => void) | null) => void
}

const KeyboardShortcutsContext = createContext<KeyboardShortcutsContextValue | null>(null)

export function useKeyboardShortcuts(): KeyboardShortcutsContextValue {
  const value = useContext(KeyboardShortcutsContext)
  if (!value) {
    throw new Error('useKeyboardShortcuts must be used within KeyboardShortcutsProvider')
  }
  return value
}

export function KeyboardShortcutsProvider({ children }: { children: ReactNode }) {
  const [helpOpen, setHelpOpen] = useState(false)
  const worldsRosterOpenerRef = useRef<(() => void) | null>(null)
  const fleetsRosterOpenerRef = useRef<(() => void) | null>(null)
  const tutorialCompleted = useGameStore((s) => s.tutorial.completed)
  const combatOpen = useBattleStore(
    (s) => (s.battle?.active ?? false) || (s.orbital?.active ?? false),
  )

  const openShortcuts = useCallback(() => setHelpOpen(true), [])
  const closeShortcuts = useCallback(() => setHelpOpen(false), [])
  const registerWorldsRosterOpener = useCallback((opener: (() => void) | null) => {
    worldsRosterOpenerRef.current = opener
  }, [])
  const registerFleetsRosterOpener = useCallback((opener: (() => void) | null) => {
    fleetsRosterOpenerRef.current = opener
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!tutorialCompleted || combatOpen) return

      if (helpOpen) {
        const action = resolveKeyboardShortcutKey(event.key, true)
        if (action.type === 'close-help') {
          event.preventDefault()
          event.stopPropagation()
          closeShortcuts()
        }
        return
      }

      if (isModalShortcutContextActive()) return
      if (isEditableShortcutTarget(event.target)) return
      if (event.metaKey || event.ctrlKey || event.altKey) return

      const action = resolveKeyboardShortcutKey(event.key, false)
      if (action.type === 'open-help') {
        event.preventDefault()
        openShortcuts()
        return
      }
      if (action.type === 'toggle-pause') {
        event.preventDefault()
        useGameStore.getState().togglePause()
        return
      }
      if (action.type === 'open-worlds-roster') {
        event.preventDefault()
        worldsRosterOpenerRef.current?.()
        return
      }
      if (action.type === 'open-fleets-roster') {
        event.preventDefault()
        fleetsRosterOpenerRef.current?.()
        return
      }
      if (action.type === 'focus-panel') {
        event.preventDefault()
        scrollToPanelShortcut(action.digit)
      }
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [closeShortcuts, combatOpen, helpOpen, openShortcuts, tutorialCompleted])

  const contextValue = useMemo(
    () => ({ openShortcuts, registerWorldsRosterOpener, registerFleetsRosterOpener }),
    [openShortcuts, registerFleetsRosterOpener, registerWorldsRosterOpener]
  )

  return (
    <KeyboardShortcutsContext.Provider value={contextValue}>
      {children}
      {helpOpen && <KeyboardShortcutsOverlay onClose={closeShortcuts} />}
    </KeyboardShortcutsContext.Provider>
  )
}