import { useMemo, useState } from 'react'
import {
  calculateResourceCycleDeltas,
  formatResourceDelta,
  formatResourceDeltaTooltip,
} from '../game/engine'
import { LORE } from '../game/lore'
import { getActiveStarSystemLabel } from '../game/galacticMandate'
import { getTechModifiers } from '../game/research'
import type { ResourceType } from '../game/types'
import { ConfirmDialog } from './ConfirmDialog'
import { MandateSaveControls } from './MandateSaveControls'
import { useGameStore } from '../store/gameStore'

const RESOURCE_ICONS: Record<ResourceType, string> = {
  minerals: '⛏️',
  energy: '⚡',
  food: '🌾',
  credits: '⚜️',
}

export function ResourceBar() {
  const resources = useGameStore((s) => s.resources)
  const tickCount = useGameStore((s) => s.tickCount)
  const empireName = useGameStore((s) => s.empireName)
  const resetGame = useGameStore((s) => s.resetGame)
  const selectedSystemId = useGameStore((s) => s.selectedSystemId)
  const stellarMapView = useGameStore((s) => s.stellarMapView)
  const starSystems = useGameStore((s) => s.starSystems)
  const planets = useGameStore((s) => s.planets)
  const researched = useGameStore((s) => s.research.researched)
  const cycleDeltas = useMemo(
    () => calculateResourceCycleDeltas(planets, getTechModifiers(researched)),
    [planets, researched]
  )
  const activeSystem = useMemo(
    () => getActiveStarSystemLabel(useGameStore.getState()),
    [selectedSystemId, stellarMapView, starSystems]
  )
  const [showNewMandateConfirm, setShowNewMandateConfirm] = useState(false)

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
      </div>
      <div className="resources">
        {(Object.keys(resources) as ResourceType[]).map((key) => {
          const net = cycleDeltas.net[key]
          const deltaClass =
            net > 0 ? 'positive' : net < 0 ? 'negative' : 'neutral'
          return (
            <div
              key={key}
              className="resource-item"
              title={LORE.resourceDescriptions[key]}
            >
              <span className="resource-icon">{RESOURCE_ICONS[key]}</span>
              <span className="resource-label">{LORE.resourceLabels[key]}</span>
              <span className="resource-amounts">
                <span className="resource-value">{Math.floor(resources[key])}</span>
                <span
                  className={`resource-delta ${deltaClass}`}
                  title={formatResourceDeltaTooltip(
                    cycleDeltas.production[key],
                    cycleDeltas.consumption[key]
                  )}
                >
                  {formatResourceDelta(net)}
                </span>
              </span>
            </div>
          )
        })}
      </div>
      <div className="resource-bar-actions">
        <MandateSaveControls />
        <button
          className="btn btn-ghost"
          onClick={() => setShowNewMandateConfirm(true)}
          title="Begin a new mandate"
        >
          New Mandate
        </button>
      </div>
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
