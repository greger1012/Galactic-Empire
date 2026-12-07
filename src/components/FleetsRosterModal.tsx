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
import { LORE } from '../game/lore'
import { formatReadableResourceNumber } from '../game/readableResourceNumber'
import {
  buildFleetsRoster,
  sortFleetsRosterRows,
  type FleetsRosterSortDirection,
  type FleetsRosterSortKey,
} from '../game/fleetsRoster'
import { getTechModifiers } from '../game/research'
import { useBattleStore } from '../store/battleStore'
import { useGameStore } from '../store/gameStore'

const COLUMN_DEFS: { key: FleetsRosterSortKey; label: string; align?: 'left' | 'right' }[] = [
  { key: 'name', label: 'Fleet' },
  { key: 'location', label: 'Location' },
  { key: 'starSystem', label: 'Star system' },
  { key: 'ships', label: 'Ships', align: 'right' },
  { key: 'strength', label: 'Strength', align: 'right' },
  { key: 'veterancy', label: 'Veterancy' },
  { key: 'doctrine', label: 'Doctrine' },
  { key: 'status', label: 'Status' },
]

export interface FleetsRosterModalProps {
  onClose: () => void
  onSelectFleet: (fleetId: string, locationPlanetId: string) => void
  restoreFocusRef?: RefObject<HTMLElement | null>
}

function ariaSortFor(
  columnKey: FleetsRosterSortKey,
  sortKey: FleetsRosterSortKey,
  direction: FleetsRosterSortDirection
): 'ascending' | 'descending' | 'none' {
  if (columnKey !== sortKey) return 'none'
  return direction === 'asc' ? 'ascending' : 'descending'
}

export function FleetsRosterModal({
  onClose,
  onSelectFleet,
  restoreFocusRef,
}: FleetsRosterModalProps) {
  const titleId = useId()
  const cardRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const fleet = useGameStore((s) => s.fleet)
  const planets = useGameStore((s) => s.planets)
  const starSystems = useGameStore((s) => s.starSystems)
  const researched = useGameStore((s) => s.research.researched)
  const fleetBattleDoctrine = useGameStore((s) => s.fleetBattleDoctrine)
  const fleetBattleXp = useGameStore((s) => s.fleetBattleXp)
  const shipyardBuild = useGameStore((s) => s.shipyardBuild)
  const selectedPlanetId = useGameStore((s) => s.selectedPlanetId)
  const orbital = useBattleStore((s) => s.orbital)
  const battle = useBattleStore((s) => s.battle)

  const [sortKey, setSortKey] = useState<FleetsRosterSortKey>('name')
  const [sortDirection, setSortDirection] = useState<FleetsRosterSortDirection>('asc')

  const mods = useMemo(() => getTechModifiers(researched), [researched])

  const combatContext = useMemo(() => {
    if (orbital?.active) {
      return {
        assaultPlanetId: orbital.pendingSetup.planetId,
        assaultPlanetName: orbital.pendingSetup.planetName,
      }
    }
    if (battle?.active) {
      return {
        assaultPlanetId: battle.planetId,
        assaultPlanetName: battle.planetName,
      }
    }
    return null
  }, [battle, orbital])

  const roster = useMemo(
    () =>
      buildFleetsRoster({
        fleet,
        planets,
        starSystems,
        mods,
        fleetBattleDoctrine,
        fleetBattleXp,
        shipyardBuild,
        selectedPlanetId,
        combat: combatContext,
      }),
    [
      fleet,
      planets,
      starSystems,
      mods,
      fleetBattleDoctrine,
      fleetBattleXp,
      shipyardBuild,
      selectedPlanetId,
      combatContext,
    ]
  )

  const displayRows = useMemo(
    () => sortFleetsRosterRows(roster.rows, sortKey, sortDirection),
    [roster.rows, sortKey, sortDirection]
  )

  const handleSort = useCallback(
    (key: FleetsRosterSortKey) => {
      if (key === sortKey) {
        setSortDirection((dir) => (dir === 'asc' ? 'desc' : 'asc'))
      } else {
        setSortKey(key)
        setSortDirection('asc')
      }
    },
    [sortKey]
  )

  const activateFleet = useCallback(
    (fleetId: string, locationPlanetId: string) => {
      onSelectFleet(fleetId, locationPlanetId)
      onClose()
      const panel = document.querySelector('.fleet-panel')
      if (panel instanceof HTMLElement) {
        panel.scrollIntoView({ behavior: scrollBehaviorForUser(), block: 'start' })
      }
    },
    [onClose, onSelectFleet]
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

  const onHeaderKeyDown = (event: KeyboardEvent, key: FleetsRosterSortKey) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      handleSort(key)
    }
  }

  return (
    <div
      className="imperial-ledger-layer fleets-roster-layer"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="fleets-roster-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div ref={cardRef} className="imperial-ledger-card panel fleets-roster-card">
        <header className="imperial-ledger-header fleets-roster-header">
          <h2 id={titleId}>Empire fleets roster</h2>
          <p className="imperial-ledger-intro">
            Every voidfleet formation at a glance — strength matches Void Armada Command. Select a
            row to focus that fleet&apos;s station in the mandate chart.
          </p>
          <button
            ref={closeRef}
            type="button"
            className="btn btn-ghost fleets-roster-close"
            onClick={onClose}
          >
            Close
          </button>
        </header>
        <div className="imperial-ledger-body fleets-roster-body">
          {displayRows.length === 0 ? (
            <p className="fleets-roster-empty" data-testid="fleets-roster-empty">
              No fleets commissioned. Order voidships from Void Armada Command when your Void Forge
              is ready.
            </p>
          ) : (
            <div className="imperial-ledger-table-wrap fleets-roster-table-wrap">
              <table className="imperial-ledger-table fleets-roster-table">
                <thead>
                  <tr>
                    {COLUMN_DEFS.map((col) => (
                      <th
                        key={col.key}
                        scope="col"
                        aria-sort={ariaSortFor(col.key, sortKey, sortDirection)}
                        className={
                          col.align === 'right' ? 'fleets-roster-th--numeric' : undefined
                        }
                      >
                        <button
                          type="button"
                          className="fleets-roster-sort-button"
                          data-testid={`fleets-roster-sort-${col.key}`}
                          onClick={() => handleSort(col.key)}
                          onKeyDown={(e) => onHeaderKeyDown(e, col.key)}
                        >
                          {col.label}
                        </button>
                      </th>
                    ))}
                    <th scope="col">Composition</th>
                  </tr>
                </thead>
                <tbody>
                  {displayRows.map((row) => (
                    <tr
                      key={row.fleetId}
                      className="fleets-roster-row"
                      data-testid={`fleets-roster-row-${row.fleetId}`}
                      tabIndex={0}
                      onClick={() => activateFleet(row.fleetId, row.locationPlanetId)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          activateFleet(row.fleetId, row.locationPlanetId)
                        }
                      }}
                    >
                      <td>
                        <span className="imperial-ledger-world-name">{row.name}</span>
                      </td>
                      <td>{row.locationPlanetName}</td>
                      <td>{row.starSystemName}</td>
                      <td className="fleets-roster-td--numeric">{row.totalShips.toLocaleString()}</td>
                      <td className="fleets-roster-td--numeric">
                        {formatReadableResourceNumber(row.totalStrength)}
                      </td>
                      <td>{row.veterancyRankName}</td>
                      <td>{row.doctrineName}</td>
                      <td>{row.status.label}</td>
                      <td className="fleets-roster-composition-cell">{row.compositionSummary}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr data-testid="fleets-roster-totals-row">
                    <th scope="row" colSpan={3}>
                      Empire total ({roster.totals.fleetCount} fleet
                      {roster.totals.fleetCount === 1 ? '' : 's'})
                    </th>
                    <td className="fleets-roster-td--numeric">
                      {roster.totals.totalShips.toLocaleString()}
                    </td>
                    <td className="fleets-roster-td--numeric">
                      {formatReadableResourceNumber(roster.totals.totalStrength)}
                    </td>
                    <td colSpan={4} />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
          <p className="imperial-ledger-legend">
            {LORE.cycleLabel} strength uses the same armada rating as Void Armada Command
          </p>
        </div>
      </div>
    </div>
  )
}