import { useMemo } from 'react'
import { getSystemConquestSummary } from '../game/systemConquestSummary'
import { useGameStore } from '../store/gameStore'

export function SystemConquestBanner({ systemId }: { systemId: string }) {
  const planets = useGameStore((s) => s.planets)
  const starSystems = useGameStore((s) => s.starSystems)

  const summary = useMemo(
    () => getSystemConquestSummary(useGameStore.getState(), systemId),
    [systemId, planets, starSystems]
  )

  if (!summary || !summary.charted) return null

  return (
    <div className={`system-conquest-banner${summary.fullySecured ? ' secured' : ''}`} data-tutorial-id="system-conquest-summary">
      <div className="system-conquest-main">
        <strong>
          {summary.systemName} · {summary.starLabel}
        </strong>
        <span className="system-conquest-secured">{summary.securedLabel}</span>
        {summary.contestedWorlds > 0 && (
          <span className="system-conquest-contested">
            {summary.contestedWorlds} contested
          </span>
        )}
        {summary.frontierWave > 0 && (
          <span className="system-conquest-frontier">Void wave {summary.frontierWave}</span>
        )}
      </div>
      <p className="system-conquest-milestone">{summary.nextMilestone}</p>
    </div>
  )
}