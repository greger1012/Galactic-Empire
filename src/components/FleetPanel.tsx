import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { SHIP_INFO } from '../game/constants'
import { formatAffordabilityHint } from '../game/affordability'
import { formatShipyardRequirementHint, getShipCost } from '../game/engine'
import {
  SHIPYARD_QUEUE_MAX,
  computeShipyardQueueEtas,
  formatShipyardEnqueueBlock,
  getShipyardEnqueueBlockReason,
} from '../game/shipyardQueue'
import { LORE } from '../game/lore'
import {
  ALLOY_PLATING_NAME,
  ALLOY_PLATING_SUMMARY,
  getAlloyPlatingCost,
} from '../game/alloyPlating'
import { getFleetCommissionAdvisory } from '../game/fleetAdvisory'
import {
  FLEET_BATTLE_DOCTRINE_ORDER,
  FLEET_BATTLE_DOCTRINES,
  formatFleetBattleDoctrineEffect,
  type FleetBattleDoctrine,
} from '../game/doctrine'
import {
  formatFleetVeterancyEffect,
  formatFleetVeterancyProgress,
  getFleetVeterancyRankInfo,
} from '../game/veterancy'
import { getFleetSummary } from '../game/fleetSummary'
import type { ShipType } from '../game/types'
import { getMandateFocus } from '../game/mandateGuide'
import { isTutorialRegionVisible } from '../game/tutorialUi'
import { useFleetPower, useGameStore, useProductionRates, useTechModifiers } from '../store/gameStore'
import { AffordabilityCostButton } from './AffordabilityCost'
import { BattleReportsModal } from './BattleReportsModal'
import { useKeyboardShortcuts } from './KeyboardShortcutsProvider'

export function FleetPanel() {
  const fleet = useGameStore((s) => s.fleet)
  const fleetBattleDoctrine = useGameStore((s) => s.fleetBattleDoctrine)
  const fleetBattleXp = useGameStore((s) => s.fleetBattleXp)
  const setFleetBattleDoctrine = useGameStore((s) => s.setFleetBattleDoctrine)
  const fleetAlloyPlating = useGameStore((s) => s.fleetAlloyPlating)
  const refitAlloyPlating = useGameStore((s) => s.refitAlloyPlating)
  const alloyPlatingCost = useMemo(() => getAlloyPlatingCost(), [])
  const resources = useGameStore((s) => s.resources)
  const strategicReserveFloors = useGameStore((s) => s.strategicReserveFloors)
  const productionRates = useProductionRates()
  const planets = useGameStore((s) => s.planets)
  const selectedPlanetId = useGameStore((s) => s.selectedPlanetId)
  const buildShip = useGameStore((s) => s.buildShip)
  const cancelQueuedShip = useGameStore((s) => s.cancelQueuedShip)
  const shipyardBuild = useGameStore((s) => s.shipyardBuild)
  const researched = useGameStore((s) => s.research.researched)
  const fleetPower = useFleetPower()
  const mods = useTechModifiers()
  const fleetSummary = useMemo(() => getFleetSummary(fleet, mods), [fleet, mods])
  const mandateFocus = useGameStore((s) => getMandateFocus(s))
  const veterancyRank = useMemo(() => getFleetVeterancyRankInfo(fleetBattleXp), [fleetBattleXp])
  const advisory = useMemo(
    () =>
      getFleetCommissionAdvisory(useGameStore.getState(), fleet, resources, mods),
    [fleet, resources, planets, selectedPlanetId, mods]
  )
  const queueEtas = useMemo(() => computeShipyardQueueEtas(shipyardBuild), [shipyardBuild])
  const battleReportCount = useGameStore((s) => s.battleReports.length)
  const [showBattleReports, setShowBattleReports] = useState(false)
  const [initialReportId, setInitialReportId] = useState<string | null>(null)
  const battleReportsOpenRef = useRef<HTMLButtonElement>(null)
  const { registerBattleReportsOpener } = useKeyboardShortcuts()

  const openBattleReports = useCallback((reportId?: string) => {
    setInitialReportId(reportId ?? null)
    setShowBattleReports(true)
  }, [])

  useEffect(() => {
    registerBattleReportsOpener((reportId?: string) => openBattleReports(reportId))
    return () => registerBattleReportsOpener(null)
  }, [openBattleReports, registerBattleReportsOpener])

  const tutorial = useGameStore((s) => s.tutorial)
  if (!isTutorialRegionVisible('fleet-panel', tutorial)) return null

  return (
    <section
      className={`panel fleet-panel${mandateFocus === 'fleet' ? ' mandate-focus' : ''}`}
      data-tutorial-id="fleet-panel"
    >
      <div className="fleet-panel-header">
        <h2>{LORE.fleetTitle}</h2>
        <button
          ref={battleReportsOpenRef}
          type="button"
          className="btn btn-ghost btn-compact fleet-battle-reports-btn"
          data-testid="fleet-battle-reports-open"
          onClick={() => openBattleReports()}
        >
          Battle reports{battleReportCount > 0 ? ` (${battleReportCount})` : ''}
        </button>
      </div>
      <div className="fleet-summary" data-testid="fleet-strength-summary">
        <div className="fleet-summary-stats">
          <span>Voidships Commissioned: {fleetSummary.totalShips}</span>
          <span>Armada Strength: {fleetPower}</span>
        </div>
        {fleetSummary.isEmpty ? (
          <p className="fleet-summary-empty">No fleets yet</p>
        ) : fleetSummary.breakdownText ? (
          <p className="fleet-summary-breakdown">{fleetSummary.breakdownText}</p>
        ) : null}
      </div>

      <div className="fleet-veterancy-control" data-testid="fleet-veterancy-control">
        <span className="fleet-veterancy-control-label" id="fleet-veterancy-label">
          Fleet veterancy
        </span>
        <span className="fleet-veterancy-control-rank" data-testid="fleet-veterancy-rank">
          {veterancyRank.name}
        </span>
        <span className="fleet-veterancy-control-progress" data-testid="fleet-veterancy-progress">
          {formatFleetVeterancyProgress(fleetBattleXp)}
        </span>
        <span
          className="fleet-veterancy-control-effect"
          data-testid="fleet-veterancy-effect"
          aria-labelledby="fleet-veterancy-label"
        >
          {formatFleetVeterancyEffect(fleetBattleXp)}
        </span>
      </div>

      <div className="fleet-doctrine-control" data-testid="fleet-battle-doctrine-control">
        <label className="fleet-doctrine-control-label" htmlFor="fleet-battle-doctrine">
          Battle doctrine
        </label>
        <select
          id="fleet-battle-doctrine"
          className="fleet-doctrine-control-select"
          data-testid="fleet-battle-doctrine-select"
          aria-label="Fleet battle doctrine before the next engagement"
          value={fleetBattleDoctrine}
          onChange={(event) =>
            setFleetBattleDoctrine(event.target.value as FleetBattleDoctrine)
          }
        >
          {FLEET_BATTLE_DOCTRINE_ORDER.map((id) => {
            const info = FLEET_BATTLE_DOCTRINES.find((entry) => entry.id === id)
            if (!info) return null
            return (
              <option key={id} value={id}>
                {info.name}
              </option>
            )
          })}
        </select>
        <span className="fleet-doctrine-control-effect" data-testid="fleet-battle-doctrine-effect">
          {formatFleetBattleDoctrineEffect(fleetBattleDoctrine)}
        </span>
      </div>

      <div
        className="fleet-plating-control"
        data-testid="fleet-alloy-plating"
        role="group"
        aria-labelledby="fleet-alloy-plating-label"
      >
        <span className="fleet-plating-control-label" id="fleet-alloy-plating-label">
          {ALLOY_PLATING_NAME}
        </span>
        {fleetAlloyPlating ? (
          <span className="fleet-plating-control-status" data-testid="fleet-alloy-plating-status">
            Fitted
          </span>
        ) : (
          <AffordabilityCostButton
            className="btn btn-secondary btn-compact"
            cost={alloyPlatingCost}
            resources={resources}
            ratesPerCycle={productionRates}
            strategicReserveFloors={strategicReserveFloors}
            onClick={refitAlloyPlating}
            label="Refit armada"
          />
        )}
        <span className="fleet-plating-control-effect" data-testid="fleet-alloy-plating-effect">
          {ALLOY_PLATING_SUMMARY}
          {fleetAlloyPlating ? '' : ' One-time refit; covers future hulls too.'}
        </span>
      </div>

      <div className="fleet-inventory">
        <h3>Active Armada</h3>
        <div className="ship-counts">
          {(Object.keys(fleet) as ShipType[]).map((type) => (
            <div key={type} className="ship-count">
              <span>{SHIP_INFO[type].icon}</span>
              <span>{SHIP_INFO[type].name}</span>
              <span className="count">{fleet[type]}</span>
            </div>
          ))}
        </div>
      </div>

      {advisory.hasTarget && (
        <div className="fleet-advisory" data-tutorial-id="fleet-advisory">
          <p className="fleet-advisory-headline">{advisory.headline}</p>
          {advisory.assemblyNote && (
            <p className="fleet-advisory-assembly" data-testid="fleet-advisory-assembly">
              {advisory.assemblyNote}
            </p>
          )}
          {advisory.hints.length > 0 && (
            <ul className="fleet-advisory-hints">
              {advisory.hints.map((hint) => {
                const stockHint = formatAffordabilityHint(resources, hint.cost, productionRates)
                return (
                  <li
                    key={hint.shipType}
                    className={`fleet-advisory-hint${hint.affordable ? '' : ' unaffordable'}${hint.improvesTier ? ' tier-up' : ''}`}
                    title={stockHint || undefined}
                  >
                    <span>
                      {hint.icon} {hint.detail}
                    </span>
                    {!hint.affordable && stockHint && (
                      <span className="fleet-advisory-tag cost-shortfall">{stockHint}</span>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}

      <div className="shipyard" data-testid="void-forge-shipyard">
        <h3>Void Forge Commission</h3>

        {(shipyardBuild.current || shipyardBuild.pendingStart || shipyardBuild.queue.length > 0) && (
          <div className="shipyard-build-status" data-testid="shipyard-build-status">
            {shipyardBuild.current && (
              <div className="shipyard-active-build" data-testid="shipyard-active-build">
                <div className="shipyard-active-build-header">
                  <span>
                    {SHIP_INFO[shipyardBuild.current.shipType].icon}{' '}
                    {SHIP_INFO[shipyardBuild.current.shipType].name}
                  </span>
                  <span className="shipyard-eta">
                    {queueEtas.currentEta ?? 0} {LORE.cycleLabel}
                    {queueEtas.currentEta === 1 ? '' : 's'} remaining
                  </span>
                </div>
                <div
                  className="shipyard-progress-track"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={shipyardBuild.current.totalCycles}
                  aria-valuenow={
                    shipyardBuild.current.totalCycles - shipyardBuild.current.cyclesRemaining
                  }
                  aria-label={`${SHIP_INFO[shipyardBuild.current.shipType].name} assembly progress`}
                >
                  <div
                    className="shipyard-progress-fill"
                    style={{
                      width: `${
                        ((shipyardBuild.current.totalCycles -
                          shipyardBuild.current.cyclesRemaining) /
                          shipyardBuild.current.totalCycles) *
                        100
                      }%`,
                    }}
                  />
                </div>
              </div>
            )}

            {shipyardBuild.pendingStart && !shipyardBuild.current && (
              <p className="shipyard-pending-start" data-testid="shipyard-pending-start">
                {SHIP_INFO[shipyardBuild.pendingStart.shipType].icon}{' '}
                {SHIP_INFO[shipyardBuild.pendingStart.shipType].name} — keel turnover next{' '}
                {LORE.cycleLabel.toLowerCase()}
              </p>
            )}

            {shipyardBuild.queue.length > 0 && (
              <ol className="shipyard-queue" data-testid="shipyard-queue">
                {shipyardBuild.queue.map((order, index) => (
                  <li key={order.id} className="shipyard-queue-item">
                    <span>
                      {SHIP_INFO[order.shipType].icon} {SHIP_INFO[order.shipType].name}
                    </span>
                    <span className="shipyard-eta">
                      ETA {queueEtas.queueEtas[index]} {LORE.cycleLabel.toLowerCase()}
                      {queueEtas.queueEtas[index] === 1 ? '' : 's'}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-compact"
                      onClick={() => cancelQueuedShip(order.id)}
                      aria-label={`Cancel queued ${SHIP_INFO[order.shipType].name}`}
                    >
                      Cancel
                    </button>
                  </li>
                ))}
              </ol>
            )}

            <p className="shipyard-queue-cap">
              Queue {shipyardBuild.queue.length}/{SHIPYARD_QUEUE_MAX}
            </p>
          </div>
        )}

        <div className="ship-grid">
          {(Object.keys(SHIP_INFO) as ShipType[]).map((type) => {
            const info = SHIP_INFO[type]
            const cost = getShipCost(type, mods)
            const tierHint = formatShipyardRequirementHint(type, planets)
            const block = getShipyardEnqueueBlockReason(
              planets,
              resources,
              shipyardBuild,
              type,
              researched
            )
            const blockHint =
              block === 'queue_full'
                ? formatShipyardEnqueueBlock(block, type)
                : block === 'tier'
                  ? tierHint || formatShipyardEnqueueBlock(block, type)
                  : tierHint || undefined

            return (
              <div key={type} className="ship-card" data-ship-type={type}>
                <span className="ship-icon">{info.icon}</span>
                <div className="ship-info">
                  <h4>{info.name}</h4>
                  <p>{info.description}</p>
                  <span className="ship-power">Armada Value: {info.attackPower}</span>
                  <span className="ship-build-time">
                    Assembly: {info.buildTime} {LORE.cycleLabel.toLowerCase()}
                    {info.buildTime === 1 ? '' : 's'}
                  </span>
                </div>
                <AffordabilityCostButton
                  className="btn btn-build"
                  cost={cost}
                  resources={resources}
                  ratesPerCycle={productionRates}
                  strategicReserveFloors={strategicReserveFloors}
                  blockHint={blockHint}
                  onClick={() => buildShip(type)}
                  label={shipyardBuild.current || shipyardBuild.pendingStart ? 'Queue' : 'Commission'}
                />
              </div>
            )
          })}
        </div>
      </div>
      {showBattleReports && (
        <BattleReportsModal
          initialReportId={initialReportId}
          restoreFocusRef={battleReportsOpenRef}
          onClose={() => {
            setShowBattleReports(false)
            setInitialReportId(null)
          }}
        />
      )}
    </section>
  )
}
