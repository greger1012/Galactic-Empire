import { useMemo } from 'react'
import { scrollBehaviorForUser } from '../a11y/prefersReducedMotion'
import { getChronicleTrackerSnapshot } from '../game/chronicleTracker'
import { useGameStore } from '../store/gameStore'

function scrollToChroniclePanel() {
  document
    .getElementById('chronicle-panel')
    ?.scrollIntoView({ behavior: scrollBehaviorForUser(), block: 'start' })
}

export function ChronicleTrackerStrip() {
  const chronicle = useGameStore((s) => s.chronicle)
  const frontierWave = useGameStore((s) => s.frontier.wave)
  const planets = useGameStore((s) => s.planets)
  const fleet = useGameStore((s) => s.fleet)
  const research = useGameStore((s) => s.research)
  const starSystems = useGameStore((s) => s.starSystems)
  const victoryKind = useGameStore((s) => s.victoryKind)

  const snapshot = useMemo(
    () => getChronicleTrackerSnapshot(useGameStore.getState()),
    [chronicle, frontierWave, planets, fleet, research, starSystems, victoryKind]
  )

  if (snapshot.masteryVictory && !snapshot.frontierUnlocked) {
    return null
  }

  return (
    <div className="chronicle-tracker-strip" data-tutorial-id="chronicle-tracker">
      <button
        type="button"
        className="chronicle-tracker-mastery"
        onClick={scrollToChroniclePanel}
        title="Open Imperial Chronicles"
      >
        <span className="chronicle-tracker-label">Mandate of Mastery</span>
        <span className="chronicle-tracker-pill">
          {snapshot.masteryFulfilled}/{snapshot.masteryRequired}
        </span>
        {snapshot.nextMastery && !snapshot.masteryVictory ? (
          <span className="chronicle-tracker-next">
            {snapshot.nextMastery.icon} Next: {snapshot.nextMastery.title} ({snapshot.nextMastery.current}/
            {snapshot.nextMastery.target})
          </span>
        ) : (
          <span className="chronicle-tracker-next done">Mastery requirements met</span>
        )}
      </button>

      {snapshot.frontierUnlocked && (
        <button
          type="button"
          className="chronicle-tracker-frontier"
          onClick={scrollToChroniclePanel}
          title="Open Void Frontier Chronicles"
        >
          <span className="chronicle-tracker-label">Void Frontier</span>
          <span className="chronicle-tracker-pill">
            {snapshot.frontierFulfilled}/{snapshot.frontierTotal}
          </span>
          {snapshot.nextFrontier ? (
            <span className="chronicle-tracker-next">
              {snapshot.nextFrontier.icon} {snapshot.nextFrontier.title} ({snapshot.nextFrontier.current}/
              {snapshot.nextFrontier.target})
            </span>
          ) : (
            <span className="chronicle-tracker-next done">All frontier chronicles fulfilled</span>
          )}
        </button>
      )}
    </div>
  )
}