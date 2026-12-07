import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from 'react'
import { handleDialogTabKey } from '../a11y/dialogFocus'
import { scrollBehaviorForUser } from '../a11y/prefersReducedMotion'
import { DEFAULT_IMPERIAL_EDICT } from '../game/edicts'
import { LEDGER_RESOURCES } from '../game/economyLedger'
import { LORE } from '../game/lore'
import { formatReadableResourceDelta } from '../game/readableResourceNumber'
import {
  buildWorldsRoster,
  filterWorldsRosterRows,
  sortWorldsRosterRows,
  type WorldsRosterFlag,
  type WorldsRosterSortDirection,
  type WorldsRosterSortKey,
} from '../game/worldsRoster'
import { getTechModifiers } from '../game/research'
import { useGameStore } from '../store/gameStore'

const FLAG_LABELS: Record<WorldsRosterFlag, string> = {
  contested: 'Contested system',
  occupation: 'Pacification',
  'near-unrest': 'Near unrest',
  'near-riots': 'Near riots',
  'war-weariness': 'War weariness',
}

const TREND_ARROWS: Record<string, string> = {
  rising: '↑',
  falling: '↓',
  steady: '→',
}

const COLUMN_DEFS: { key: WorldsRosterSortKey; label: string; align?: 'left' | 'right' }[] = [
  { key: 'name', label: 'World' },
  { key: 'starSystem', label: 'Star system' },
  { key: 'designation', label: 'Designation' },
  { key: 'population', label: 'Population', align: 'right' },
  { key: 'contentment', label: 'Contentment', align: 'right' },
  { key: 'minerals', label: 'Min net', align: 'right' },
  { key: 'energy', label: 'En net', align: 'right' },
  { key: 'food', label: 'Food net', align: 'right' },
  { key: 'credits', label: 'Cr net', align: 'right' },
  { key: 'alloys', label: 'Alloy net', align: 'right' },
]

export interface WorldsRosterModalProps {
  onClose: () => void
  onSelectPlanet: (planetId: string) => void
  restoreFocusRef?: RefObject<HTMLElement | null>
}

function ariaSortFor(
  columnKey: WorldsRosterSortKey,
  sortKey: WorldsRosterSortKey,
  direction: WorldsRosterSortDirection
): 'ascending' | 'descending' | 'none' {
  if (columnKey !== sortKey) return 'none'
  return direction === 'asc' ? 'ascending' : 'descending'
}

export function WorldsRosterModal({
  onClose,
  onSelectPlanet,
  restoreFocusRef,
}: WorldsRosterModalProps) {
  const titleId = useId()
  const cardRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const planets = useGameStore((s) => s.planets)
  const starSystems = useGameStore((s) => s.starSystems)
  const researched = useGameStore((s) => s.research.researched)
  const titheRate = useGameStore((s) => s.titheRate)
  const imperialEdict = useGameStore((s) => s.imperialEdict) ?? DEFAULT_IMPERIAL_EDICT
  const resources = useGameStore((s) => s.resources)
  const treasuryLoan = useGameStore((s) => s.treasuryLoan)
  const warWeariness = useGameStore((s) => s.warWeariness)
  const treasuryDefaultContentmentCycles = useGameStore((s) => s.treasuryDefaultContentmentCycles)

  const [filterText, setFilterText] = useState('')
  const [sortKey, setSortKey] = useState<WorldsRosterSortKey>('name')
  const [sortDirection, setSortDirection] = useState<WorldsRosterSortDirection>('asc')

  const mods = useMemo(() => getTechModifiers(researched), [researched])

  const roster = useMemo(
    () =>
      buildWorldsRoster({
        planets,
        starSystems,
        mods,
        titheRate,
        imperialEdict,
        stockpile: resources,
        treasuryLoan,
        warWeariness,
        treasuryDefaultContentmentCycles,
      }),
    [
      planets,
      starSystems,
      mods,
      titheRate,
      imperialEdict,
      resources,
      treasuryLoan,
      warWeariness,
      treasuryDefaultContentmentCycles,
    ]
  )

  const displayRows = useMemo(() => {
    const filtered = filterWorldsRosterRows(roster.rows, filterText)
    return sortWorldsRosterRows(filtered, sortKey, sortDirection)
  }, [roster.rows, filterText, sortKey, sortDirection])

  const handleSort = useCallback((key: WorldsRosterSortKey) => {
    if (key === sortKey) {
      setSortDirection((dir) => (dir === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDirection('asc')
    }
  }, [sortKey])

  const activatePlanet = useCallback(
    (planetId: string) => {
      onSelectPlanet(planetId)
      onClose()
      const panel = document.querySelector('[data-tutorial-id="planet-panel"]')
      if (panel instanceof HTMLElement) {
        panel.scrollIntoView({ behavior: scrollBehaviorForUser(), block: 'start' })
      }
    },
    [onClose, onSelectPlanet]
  )

  useEffect(() => {
    closeRef.current?.focus()
    return () => {
      restoreFocusRef?.current?.focus()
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
      const card = cardRef.current
      if (card) handleDialogTabKey(event, card)
      event.stopPropagation()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [onClose])

  const onHeaderKeyDown = (event: KeyboardEvent, key: WorldsRosterSortKey) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      handleSort(key)
    }
  }

  return (
    <div
      className="imperial-ledger-layer worlds-roster-layer"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="worlds-roster-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div ref={cardRef} className="imperial-ledger-card panel worlds-roster-card">
        <header className="imperial-ledger-header">
          <h2 id={titleId}>Empire worlds roster</h2>
          <p className="imperial-ledger-intro">
            Every throne world at a glance — net output matches the Imperial Ledger. Select a row to
            open that world&apos;s mandate panel.
          </p>
          <label className="worlds-roster-filter">
            <span className="imperial-ledger-sr-only">Filter by world or star system</span>
            <input
              type="search"
              className="worlds-roster-filter-input"
              data-testid="worlds-roster-filter"
              placeholder="Filter by world or system…"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
            />
          </label>
          <button
            ref={closeRef}
            type="button"
            className="btn btn-ghost worlds-roster-close"
            onClick={onClose}
          >
            Close
          </button>
        </header>
        <div className="imperial-ledger-body worlds-roster-body">
          <div className="imperial-ledger-table-wrap worlds-roster-table-wrap">
            <table className="imperial-ledger-table worlds-roster-table">
              <thead>
                <tr>
                  {COLUMN_DEFS.map((col) => (
                    <th
                      key={col.key}
                      scope="col"
                      aria-sort={ariaSortFor(col.key, sortKey, sortDirection)}
                      className={col.align === 'right' ? 'worlds-roster-th--numeric' : undefined}
                    >
                      <button
                        type="button"
                        className="worlds-roster-sort-button"
                        data-testid={`worlds-roster-sort-${col.key}`}
                        onClick={() => handleSort(col.key)}
                        onKeyDown={(e) => onHeaderKeyDown(e, col.key)}
                      >
                        {col.label}
                      </button>
                    </th>
                  ))}
                  <th scope="col">Flags</th>
                </tr>
              </thead>
              <tbody>
                {displayRows.map((row) => (
                  <tr
                    key={row.planetId}
                    className="worlds-roster-row"
                    data-testid={`worlds-roster-row-${row.planetId}`}
                    tabIndex={0}
                    onClick={() => activatePlanet(row.planetId)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        activatePlanet(row.planetId)
                      }
                    }}
                  >
                    <td>
                      <span className="imperial-ledger-world-name">{row.name}</span>
                    </td>
                    <td>{row.starSystemName}</td>
                    <td>{row.designation}</td>
                    <td className="worlds-roster-td--numeric">
                      {row.population.toLocaleString()}
                    </td>
                    <td className="worlds-roster-td--numeric">
                      <span data-testid={`worlds-roster-contentment-${row.planetId}`}>
                        {row.contentment}{' '}
                        <span aria-hidden="true">{TREND_ARROWS[row.contentmentTrend]}</span>
                        <span className="imperial-ledger-sr-only">
                          {row.contentmentTrend}
                        </span>
                      </span>
                    </td>
                    {LEDGER_RESOURCES.map((resource) => (
                      <td key={resource} className="worlds-roster-td--numeric">
                        {formatReadableResourceDelta(row.net[resource])}
                      </td>
                    ))}
                    <td className="worlds-roster-flags-cell">
                      {row.flags.length === 0 ? (
                        <span className="worlds-roster-flags-empty">—</span>
                      ) : (
                        <ul className="worlds-roster-flags" aria-label="World status flags">
                          {row.flags.map((flag) => (
                            <li key={flag} title={FLAG_LABELS[flag]}>
                              {FLAG_LABELS[flag]}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr data-testid="worlds-roster-totals-row">
                  <th scope="row" colSpan={5}>
                    Empire total ({displayRows.length} world{displayRows.length === 1 ? '' : 's'}
                    {filterText.trim() ? ' shown' : ''})
                  </th>
                  {LEDGER_RESOURCES.map((resource) => (
                    <td key={resource} className="worlds-roster-td--numeric">
                      {formatReadableResourceDelta(
                        filterText.trim()
                          ? displayRows.reduce((sum, row) => sum + row.net[resource], 0)
                          : roster.totals.net[resource]
                      )}
                    </td>
                  ))}
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="imperial-ledger-legend">
            {LORE.cycleLabel} net per resource · contentment trend is drift this cycle
          </p>
        </div>
      </div>
    </div>
  )
}