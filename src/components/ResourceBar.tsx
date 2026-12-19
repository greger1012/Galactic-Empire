import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { RESOURCE_TYPES } from '../game/affordability'
import {
  EDICT_CHANGE_CREDIT_COST,
  EDICT_LABELS,
  EDICT_ORDER,
  DEFAULT_IMPERIAL_EDICT,
  formatEdictEffectSummary,
  type ImperialEdict,
} from '../game/edicts'
import {
  TITHE_LABELS,
  TITHE_ORDER,
  type TitheRate,
  formatTitheEffectSummary,
} from '../game/tithe'
import { LORE } from '../game/lore'
import {
  formatWarWearinessTooltip,
  resolveWarWeariness,
  resolveWarWearinessQuietCycles,
  warWearinessTrendLabel,
} from '../game/warWeariness'
import { getActiveStarSystemLabel } from '../game/galacticMandate'
import { summarizePlanetTroubleSpots } from '../game/planetAlerts'
import { isStockpileBelowReserve } from '../game/strategicReserves'
import type { ResourceType } from '../game/types'
import { ConfirmDialog } from './ConfirmDialog'
import { ImperialLedgerModal } from './ImperialLedgerModal'
import { FleetsRosterModal } from './FleetsRosterModal'
import { WorldsRosterModal } from './WorldsRosterModal'
import { LastSavedIndicator } from './LastSavedIndicator'
import { MandateSaveControls } from './MandateSaveControls'
import { ResourceBarItem } from './ResourceBarItem'
import { useEconomyCycleSnapshot, useGameStore } from '../store/gameStore'
import { useKeyboardShortcuts } from './KeyboardShortcutsProvider'
import { isModalShortcutContextActive } from '../keyboard/keyboardShortcuts'
import { isTutorialRegionVisible } from '../game/tutorialUi'

const RESOURCE_ICONS: Record<ResourceType, string> = {
  minerals: '⛏️',
  energy: '⚡',
  food: '🌾',
  credits: '⚜️',
  alloys: '🔩',
}

export function ResourceBar() {
  const resources = useGameStore((s) => s.resources)
  const strategicReserveFloors = useGameStore((s) => s.strategicReserveFloors)
  const tickCount = useGameStore((s) => s.tickCount)
  const empireName = useGameStore((s) => s.empireName)
  const resetGame = useGameStore((s) => s.resetGame)
  const selectedSystemId = useGameStore((s) => s.selectedSystemId)
  const stellarMapView = useGameStore((s) => s.stellarMapView)
  const starSystems = useGameStore((s) => s.starSystems)
  const planets = useGameStore((s) => s.planets)
  const titheRate = useGameStore((s) => s.titheRate)
  const setTitheRate = useGameStore((s) => s.setTitheRate)
  const imperialEdict = useGameStore((s) => s.imperialEdict) ?? DEFAULT_IMPERIAL_EDICT
  const edictCooldownCycles = useGameStore((s) => s.edictCooldownCycles) ?? 0
  const setImperialEdict = useGameStore((s) => s.setImperialEdict)
  const { ledger, foundryInputRatio } = useEconomyCycleSnapshot()
  const cycleDeltas = ledger.cycle
  const alloyNote =
    foundryInputRatio < 1
      ? `Foundry inputs short — running at ${Math.round(foundryInputRatio * 100)}%`
      : undefined
  const activeSystem = useMemo(
    () => getActiveStarSystemLabel(useGameStore.getState()),
    [selectedSystemId, stellarMapView, starSystems]
  )
  const [showNewMandateConfirm, setShowNewMandateConfirm] = useState(false)
  const [showImperialLedger, setShowImperialLedger] = useState(false)
  const [showWorldsRoster, setShowWorldsRoster] = useState(false)
  const [showFleetsRoster, setShowFleetsRoster] = useState(false)
  const imperialLedgerOpenRef = useRef<HTMLButtonElement>(null)
  const worldsRosterOpenRef = useRef<HTMLButtonElement>(null)
  const fleetsRosterOpenRef = useRef<HTMLButtonElement>(null)
  const {
    openShortcuts,
    registerFleetsRosterOpener,
    registerImperialLedgerOpener,
    registerWorldsRosterOpener,
  } = useKeyboardShortcuts()
  const openWorldsRoster = useCallback(() => setShowWorldsRoster(true), [])
  const openFleetsRoster = useCallback(() => setShowFleetsRoster(true), [])
  const openImperialLedger = useCallback(() => setShowImperialLedger(true), [])

  useEffect(() => {
    registerWorldsRosterOpener(openWorldsRoster)
    return () => registerWorldsRosterOpener(null)
  }, [openWorldsRoster, registerWorldsRosterOpener])
  useEffect(() => {
    registerFleetsRosterOpener(openFleetsRoster)
    return () => registerFleetsRosterOpener(null)
  }, [openFleetsRoster, registerFleetsRosterOpener])
  useEffect(() => {
    registerImperialLedgerOpener(openImperialLedger)
    return () => registerImperialLedgerOpener(null)
  }, [openImperialLedger, registerImperialLedgerOpener])
  const tutorial = useGameStore((s) => s.tutorial)
  const tutorialCompleted = tutorial.completed
  const markTutorialLedgerOpened = useGameStore((s) => s.markTutorialLedgerOpened)
  const showHeaderPolicy = isTutorialRegionVisible('header-policy', tutorial)
  const showHeaderRosters = isTutorialRegionVisible('header-rosters', tutorial)
  const showHeaderLedger = isTutorialRegionVisible('header-ledger', tutorial)
  const showHeaderShortcuts = isTutorialRegionVisible('header-shortcuts', tutorial)
  const clockPaused = useGameStore((s) => s.paused)
  const togglePause = useGameStore((s) => s.togglePause)
  const selectPlanet = useGameStore((s) => s.selectPlanet)
  const troubleSpots = useMemo(() => summarizePlanetTroubleSpots(planets), [planets])
  const warWeariness = useGameStore((s) => s.warWeariness)
  const warWearinessQuietCycles = useGameStore((s) => s.warWearinessQuietCycles)
  const wearinessValue = resolveWarWeariness({ warWeariness })
  const wearinessTrend = warWearinessTrendLabel(resolveWarWearinessQuietCycles({ warWearinessQuietCycles }))
  const wearinessTooltip = formatWarWearinessTooltip(
    wearinessValue,
    resolveWarWearinessQuietCycles({ warWearinessQuietCycles })
  )
  const wearinessDeltaClass =
    warWearinessQuietCycles != null && warWearinessQuietCycles <= 1
      ? 'negative'
      : wearinessValue > 0
        ? 'positive'
        : 'neutral'

  return (
    <header className="resource-bar" data-tutorial-id="resource-bar">
      <div className="empire-info">
        <span className="empire-mandate">{LORE.empireTitle}</span>
        <h1 className="empire-name">{empireName}</h1>
        <span className="tick-counter">
          {LORE.cycleLabel} {tickCount} · {LORE.gameSubtitle}
        </span>
        <span className="active-system-context" title="Stellar cartograph focus">
          📍 {activeSystem.name} · {activeSystem.starLabel} · {activeSystem.viewLabel}
        </span>
        {showHeaderPolicy && (
        <div className="tithe-control" data-testid="tithe-control">
          <label className="tithe-control-label" htmlFor="empire-tithe-rate">
            Imperial tithe
          </label>
          <select
            id="empire-tithe-rate"
            className="tithe-control-select"
            value={titheRate}
            data-testid="tithe-rate-select"
            aria-label="Empire tithe rate policy"
            onChange={(event) => setTitheRate(event.target.value as TitheRate)}
          >
            {TITHE_ORDER.map((rate) => (
              <option key={rate} value={rate}>
                {TITHE_LABELS[rate]}
              </option>
            ))}
          </select>
          <span className="tithe-control-effect" data-testid="tithe-rate-effect">
            {formatTitheEffectSummary(titheRate)}
          </span>
        </div>
        )}
        {showHeaderPolicy && (
        <div className="edicts-control" data-testid="edicts-control">
          <label className="edicts-control-label" htmlFor="empire-imperial-edict">
            Imperial edict
          </label>
          <select
            id="empire-imperial-edict"
            className="edicts-control-select"
            value={imperialEdict}
            data-testid="imperial-edict-select"
            aria-label="Imperial edict policy"
            aria-describedby="imperial-edict-effect imperial-edict-meta"
            onChange={(event) => setImperialEdict(event.target.value as ImperialEdict)}
          >
            {EDICT_ORDER.map((edict) => (
              <option key={edict} value={edict}>
                {EDICT_LABELS[edict]}
              </option>
            ))}
          </select>
          <span className="edicts-control-effect" id="imperial-edict-effect" data-testid="imperial-edict-effect">
            {formatEdictEffectSummary(imperialEdict)}
          </span>
          <span className="edicts-control-meta" id="imperial-edict-meta" data-testid="imperial-edict-meta">
            {edictCooldownCycles > 0
              ? `Cooldown: ${edictCooldownCycles} cycle${edictCooldownCycles === 1 ? '' : 's'}`
              : `Change cost: ${EDICT_CHANGE_CREDIT_COST} cr (None is free)`}
          </span>
          {imperialEdict !== 'none' && (
            <span className="edicts-control-active" data-testid="imperial-edict-active">
              Active: {EDICT_LABELS[imperialEdict]}
            </span>
          )}
        </div>
        )}
      </div>
      <div className="resources">
        {showHeaderPolicy && (
        <div
          className="resource-item war-weariness-indicator"
          data-testid="war-weariness-indicator"
          title={wearinessTooltip}
          aria-label={`War weariness ${wearinessValue} out of 100. ${wearinessTrend}.`}
        >
          <span className="resource-icon" aria-hidden="true">
            ⚔️
          </span>
          <span className="resource-label">Weariness</span>
          <span className="resource-amounts">
            <span className="resource-value">{wearinessValue}</span>
            <span className={`resource-delta ${wearinessDeltaClass}`} data-testid="war-weariness-trend">
              {wearinessTrend}
            </span>
          </span>
        </div>
        )}
        {RESOURCE_TYPES.map((key) => (
          <ResourceBarItem
            key={key}
            resourceKey={key}
            fullName={LORE.resourceLabels[key]}
            description={LORE.resourceDescriptions[key]}
            icon={RESOURCE_ICONS[key]}
            shortLabel={LORE.resourceLabels[key]}
            amount={resources[key]}
            netPerCycle={cycleDeltas.net[key]}
            production={cycleDeltas.production[key]}
            consumption={cycleDeltas.consumption[key]}
            note={key === 'alloys' ? alloyNote : undefined}
            belowReserve={isStockpileBelowReserve(resources[key], key, strategicReserveFloors)}
          />
        ))}
      </div>
      <div className="resource-bar-actions">
        {troubleSpots.troubleSpotCount > 0 && (
          <button
            type="button"
            className="btn btn-ghost trouble-spots-control"
            data-testid="trouble-spots-control"
            title="Jump to the most urgent world in revolt or unrest"
            aria-label={`Trouble spots: ${troubleSpots.troubleSpotCount} world${troubleSpots.troubleSpotCount === 1 ? '' : 's'} need attention`}
            onClick={() => {
              const id = troubleSpots.mostUrgentPlanetId
              if (id) selectPlanet(id)
            }}
          >
            Trouble spots: {troubleSpots.troubleSpotCount}
          </button>
        )}
        {clockPaused && (
          <span className="mandate-clock-paused" data-testid="mandate-clock-paused">
            Paused
          </span>
        )}
        <LastSavedIndicator />
        {showHeaderLedger && (
        <button
          ref={imperialLedgerOpenRef}
          type="button"
          className="btn btn-ghost"
          data-testid="imperial-ledger-open"
          onClick={() => {
            markTutorialLedgerOpened()
            setShowImperialLedger(true)
          }}
          aria-haspopup="dialog"
        >
          Imperial Ledger
        </button>
        )}
        {showHeaderRosters && (
        <button
          ref={worldsRosterOpenRef}
          type="button"
          className="btn btn-ghost"
          data-testid="worlds-roster-open"
          onClick={() => setShowWorldsRoster(true)}
          aria-haspopup="dialog"
          title="Empire worlds roster (W)"
        >
          Worlds roster
        </button>
        )}
        {showHeaderRosters && (
        <button
          ref={fleetsRosterOpenRef}
          type="button"
          className="btn btn-ghost"
          data-testid="fleets-roster-open"
          onClick={() => setShowFleetsRoster(true)}
          aria-haspopup="dialog"
          title="Empire fleets roster (R)"
        >
          Fleets roster
        </button>
        )}
        <MandateSaveControls />
        <button
          type="button"
          className="btn btn-ghost"
          onClick={togglePause}
          aria-pressed={clockPaused}
          aria-label={clockPaused ? 'Resume mandate clock' : 'Pause mandate clock'}
          title={clockPaused ? 'Resume mandate clock (P)' : 'Pause mandate clock (P)'}
        >
          {clockPaused ? 'Resume' : 'Pause'}
        </button>
        {showHeaderShortcuts && (
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => {
            if (tutorialCompleted && !isModalShortcutContextActive()) openShortcuts()
          }}
          title="Keyboard shortcuts (?)"
        >
          ? Shortcuts
        </button>
        )}
        <button
          className="btn btn-ghost"
          onClick={() => setShowNewMandateConfirm(true)}
          title="Begin a new mandate"
        >
          New Mandate
        </button>
      </div>
      {showImperialLedger && (
        <ImperialLedgerModal
          onClose={() => setShowImperialLedger(false)}
          restoreFocusRef={imperialLedgerOpenRef}
        />
      )}
      {showWorldsRoster && (
        <WorldsRosterModal
          onClose={() => setShowWorldsRoster(false)}
          restoreFocusRef={worldsRosterOpenRef}
          onSelectPlanet={selectPlanet}
        />
      )}
      {showFleetsRoster && (
        <FleetsRosterModal
          onClose={() => setShowFleetsRoster(false)}
          restoreFocusRef={fleetsRosterOpenRef}
          onSelectFleet={(_fleetId, locationPlanetId) => selectPlanet(locationPlanetId)}
        />
      )}
      {showNewMandateConfirm && (
        <ConfirmDialog
          title="Begin a new mandate?"
          message="This resets all progress, fleets, worlds, and chronicle records. Export a save first if you want a backup."
          confirmLabel="Reset mandate"
          onConfirm={() => {
            resetGame()
            setShowNewMandateConfirm(false)
          }}
          onCancel={() => setShowNewMandateConfirm(false)}
        />
      )}
    </header>
  )
}
