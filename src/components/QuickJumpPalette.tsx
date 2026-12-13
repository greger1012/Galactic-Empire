import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react'
import { handleDialogTabKey } from '../a11y/dialogFocus'
import {
  buildQuickJumpCatalog,
  QUICK_JUMP_TAG_LABELS,
  rankQuickJumpItems,
  runQuickJumpAction,
  type QuickJumpItem,
} from '../game/quickJump'
import { scrollToPanelShortcut } from '../keyboard/keyboardShortcuts'
import { useGameStore } from '../store/gameStore'
import { useKeyboardShortcuts } from './KeyboardShortcutsProvider'

export interface QuickJumpPaletteProps {
  onClose: () => void
  restoreFocusRef?: RefObject<HTMLElement | null>
}

function kindLabel(kind: QuickJumpItem['kind']): string {
  switch (kind) {
    case 'planet':
      return 'World'
    case 'system':
      return 'Star system'
    case 'action':
      return 'Action'
    default:
      return ''
  }
}

export function QuickJumpPalette({ onClose, restoreFocusRef }: QuickJumpPaletteProps) {
  const titleId = useId()
  const listboxId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const planets = useGameStore((s) => s.planets)
  const starSystems = useGameStore((s) => s.starSystems)
  const selectPlanet = useGameStore((s) => s.selectPlanet)
  const selectStarSystem = useGameStore((s) => s.selectStarSystem)

  const {
    openShortcuts,
    openImperialLedger,
    openWorldsRoster,
    openFleetsRoster,
    openBattleReports,
  } = useKeyboardShortcuts()

  const [query, setQuery] = useState('')
  const [highlightIndex, setHighlightIndex] = useState(0)

  const catalog = useMemo(
    () => buildQuickJumpCatalog({ planets, starSystems }),
    [planets, starSystems]
  )

  const results = useMemo(() => rankQuickJumpItems(catalog, query), [catalog, query])

  const activeIndex =
    results.length === 0 ? 0 : Math.min(highlightIndex, results.length - 1)

  const resultsRef = useRef(results)
  const highlightRef = useRef(activeIndex)
  resultsRef.current = results
  highlightRef.current = activeIndex

  const activateItem = useCallback(
    (item: QuickJumpItem) => {
      onClose()
      runQuickJumpAction(item.action, {
        selectPlanet,
        selectStarSystem,
        openImperialLedger,
        openWorldsRoster,
        openFleetsRoster,
        openBattleReports,
        openShortcuts,
        scrollToPanelDigit: scrollToPanelShortcut,
      })
    },
    [
      onClose,
      openBattleReports,
      openFleetsRoster,
      openImperialLedger,
      openShortcuts,
      openWorldsRoster,
      selectPlanet,
      selectStarSystem,
    ]
  )

  useEffect(() => {
    inputRef.current?.focus()
    const restoreTarget = restoreFocusRef?.current ?? null
    return () => {
      restoreTarget?.focus()
    }
  }, [restoreFocusRef])

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onClose()
        return
      }

      const list = resultsRef.current
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        event.stopPropagation()
        if (list.length === 0) return
        const next = (highlightRef.current + 1) % list.length
        highlightRef.current = next
        setHighlightIndex(next)
        return
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault()
        event.stopPropagation()
        if (list.length === 0) return
        const next = (highlightRef.current - 1 + list.length) % list.length
        highlightRef.current = next
        setHighlightIndex(next)
        return
      }
      if (event.key === 'Enter') {
        event.preventDefault()
        event.stopPropagation()
        const item = list[highlightRef.current]
        if (item) activateItem(item)
        return
      }

      const card = cardRef.current

      if (card) handleDialogTabKey(event, card)
      event.stopPropagation()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [activateItem, onClose])

  const activeDescendantId =
    results.length > 0 ? `quick-jump-option-${results[activeIndex]?.id}` : undefined

  return (
    <div
      className="confirm-dialog-layer quick-jump-layer"
      role="presentation"
      data-testid="quick-jump-palette"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={cardRef}
        className="confirm-dialog-card panel quick-jump-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <h3 id={titleId} className="quick-jump-title">
          Quick jump
        </h3>
        <label className="quick-jump-field">
          <span className="imperial-ledger-sr-only">Search worlds, systems, and panels</span>
          <input
            ref={inputRef}
            type="search"
            className="quick-jump-input"
            data-testid="quick-jump-input"
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls={listboxId}
            aria-activedescendant={activeDescendantId}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
            placeholder="Jump to a world, system, or panel…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              highlightRef.current = 0
              setHighlightIndex(0)
            }}
          />
        </label>
        <ul
          id={listboxId}
          className="quick-jump-results"
          role="listbox"
          aria-label="Quick jump results"
        >
          {results.length === 0 ? (
            <li className="quick-jump-empty" role="presentation">
              No matches for your search.
            </li>
          ) : (
            results.map((item, index) => {
              const optionId = `quick-jump-option-${item.id}`
              const isActive = index === activeIndex
              return (
                <li
                  key={item.id}
                  id={optionId}
                  role="option"
                  aria-selected={isActive}
                  className={`quick-jump-option${isActive ? ' quick-jump-option--active' : ''}`}
                  data-testid={`quick-jump-option-${item.id}`}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => activateItem(item)}
                >
                  <span className="quick-jump-option-kind">{kindLabel(item.kind)}</span>
                  <span className="quick-jump-option-label">{item.label}</span>
                  {item.detail ? (
                    <span className="quick-jump-option-detail">{item.detail}</span>
                  ) : null}
                  {item.tag ? (
                    <span className={`quick-jump-tag quick-jump-tag--${item.tag}`}>
                      {QUICK_JUMP_TAG_LABELS[item.tag]}
                    </span>
                  ) : null}
                </li>
              )
            })
          )}
        </ul>
      </div>
    </div>
  )
}