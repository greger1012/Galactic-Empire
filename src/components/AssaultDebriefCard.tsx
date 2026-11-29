import { LORE } from '../game/lore'
import type { AssaultDebriefModel } from '../game/assaultDebrief'

interface AssaultDebriefCardProps {
  model: AssaultDebriefModel
  onDismiss: () => void
}

export function AssaultDebriefCard({ model, onDismiss }: AssaultDebriefCardProps) {
  return (
    <div
      className="assault-debrief-layer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="assault-debrief-title"
    >
      <div className="assault-debrief-card panel">
        <p className="assault-debrief-tag">Mandate assault debrief</p>
        <h3 id="assault-debrief-title">
          {model.victory ? LORE.battle.victory : LORE.battle.defeat} — {model.planetName}
        </h3>

        <section className="assault-debrief-section">
          <h4>Orbital phase</h4>
          <p>{model.orbitalChronicle ?? 'Void records unavailable for this engagement.'}</p>
        </section>

        <section className="assault-debrief-section">
          <h4>Ground legions</h4>
          <ul className="assault-debrief-stats">
            <li>
              Cadre survived: {model.legionsSurvived}/{model.legionsDeployed} ({model.survivalPercent}%)
            </li>
            <li>Hostile roster: {model.hostileRoster}</li>
            <li>Biome: {model.biomeLabel}</li>
            <li>Engagement duration: {model.durationSeconds}s</li>
            {model.isFrontierBoss && <li>Apex bastion shattered — frontier pressure eases briefly.</li>}
          </ul>
        </section>

        <section className="assault-debrief-section">
          <h4>Outcome</h4>
          <p>
            {model.victory
              ? `${model.planetName} enters Throne law. Review pacification and production on the stellar cartograph.`
              : `Assault broken at ${model.planetName}. The void armada bears heavy losses — regroup before reissuing the mandate.`}
          </p>
        </section>

        <button type="button" className="btn btn-primary assault-debrief-confirm" onClick={onDismiss}>
          Return to stellar cartograph
        </button>
      </div>
    </div>
  )
}