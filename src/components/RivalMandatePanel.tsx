import { useMemo } from 'react'
import {
  getRivalMandateRows,
  getRivalPulseSummary,
  type ReprisalRiskTier,
} from '../game/rivalMandateBoard'
import { LORE } from '../game/lore'
import { useGameStore } from '../store/gameStore'

const REPRISAL_LABELS: Record<ReprisalRiskTier, string> = {
  dormant: 'Dormant',
  watch: 'Watch',
  elevated: 'Elevated',
}

export function RivalMandatePanel() {
  const tickCount = useGameStore((s) => s.tickCount)
  const planets = useGameStore((s) => s.planets)
  const frontierWave = useGameStore((s) => s.frontier.wave)

  const rows = useMemo(
    () => getRivalMandateRows(useGameStore.getState()),
    [tickCount, planets, frontierWave]
  )
  const pulseSummary = useMemo(() => getRivalPulseSummary(tickCount), [tickCount])

  if (rows.length === 0) return null

  return (
    <section className="panel rival-mandate-panel" data-tutorial-id="rival-mandate-board">
      <h2>Rival Mandate Board</h2>
      <p className="rival-mandate-subtitle">{pulseSummary}</p>

      <ul className="rival-mandate-list">
        {rows.map((row) => (
          <li
            key={row.factionId}
            className={`rival-mandate-card reprisal-${row.reprisalRisk}`}
            style={{ borderLeftColor: row.color }}
          >
            <div className="rival-mandate-card-header">
              <strong>{row.shortName}</strong>
              <span className="rival-contested">{row.contestedWorlds} contested</span>
            </div>
            <p className="rival-motto">"{row.motto}"</p>
            <div className="rival-mandate-meta">
              <span>
                Next pulse ({row.pulseInCycles}c):{' '}
                {row.mayPulse ? row.likelyPulseLabel : 'Low activity'}
              </span>
            </div>
            <div className="rival-reprisal-line">
              <span>Reprisal risk: {REPRISAL_LABELS[row.reprisalRisk]}</span>
              {row.reprisalRisk !== 'dormant' && (
                <span className="rival-reprisal-detail">
                  {row.hotSystemCount} mixed system{row.hotSystemCount === 1 ? '' : 's'} · ~
                  {row.reprisalChancePercent}% on next conquest
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>

      <p className="rival-mandate-footnote">
        {LORE.cycleLabel}s advance rival agendas. Conquests in shared star systems may trigger
        garrison reprisals.
      </p>
    </section>
  )
}