import { useId, useMemo } from 'react'
import {
  buildPlanetProductionBreakdown,
  formatProductionBreakdownAmount,
  type PlanetProductionBreakdownLine,
} from '../game/planetProductionBreakdown'
import { LORE } from '../game/lore'
import { DEFAULT_IMPERIAL_EDICT } from '../game/edicts'
import { LEDGER_RESOURCES } from '../game/economyLedger'
import type { ProductionRates, ResourceType } from '../game/types'
import { useGameStore, useTechModifiers } from '../store/gameStore'

const RESOURCE_ICONS: Record<ResourceType, string> = {
  minerals: '⛏️',
  energy: '⚡',
  food: '🌾',
  credits: '⚜️',
  alloys: '🔩',
}

function lineHasVisibleValues(values: ProductionRates): boolean {
  return LEDGER_RESOURCES.some((resource) => Math.abs(values[resource]) > 1e-9)
}

function formatLineAmounts(values: ProductionRates): string {
  const parts = LEDGER_RESOURCES.map((resource) => {
    const amount = values[resource]
    const formatted = formatProductionBreakdownAmount(amount)
    if (formatted === '—') return null
    return `${RESOURCE_ICONS[resource]}${formatted}`
  }).filter((part): part is string => part != null)
  return parts.length > 0 ? parts.join(' ') : '—'
}

function BreakdownRow({ line }: { line: PlanetProductionBreakdownLine }) {
  if (line.kind !== 'net' && line.kind !== 'subtotal' && !lineHasVisibleValues(line.values)) {
    return null
  }
  const rowClass = [
    'planet-production-row',
    `planet-production-row--${line.kind}`,
  ].join(' ')
  return (
    <div className={rowClass} data-testid={`production-breakdown-${line.kind}`}>
      <span className="planet-production-label">
        {line.label}
        {line.multiplier != null && line.multiplier !== 1 && (
          <span className="planet-production-mult">
            {' '}
            ({line.multiplier === 1 ? '×1' : `×${line.multiplier.toFixed(2).replace(/\.?0+$/, '')}`})
          </span>
        )}
      </span>
      <span className="planet-production-amounts">{formatLineAmounts(line.values)}</span>
    </div>
  )
}

export function PlanetProductionBreakdownSection({ planetId }: { planetId: string }) {
  const sectionId = useId()
  const planets = useGameStore((s) => s.planets)
  const resources = useGameStore((s) => s.resources)
  const titheRate = useGameStore((s) => s.titheRate)
  const imperialEdict = useGameStore((s) => s.imperialEdict) ?? DEFAULT_IMPERIAL_EDICT
  const mods = useTechModifiers()
  const planet = useMemo(
    () => planets.find((candidate) => candidate.id === planetId),
    [planets, planetId]
  )

  const breakdown = useMemo(() => {
    if (!planet || planet.owner !== 'player') return null
    return buildPlanetProductionBreakdown({
      planet,
      planets,
      mods,
      titheRate,
      imperialEdict,
      stockpile: resources,
    })
  }, [planet, planets, mods, titheRate, imperialEdict, resources])

  if (!breakdown) return null

  return (
    <details className="planet-production-breakdown" data-testid="planet-production-breakdown">
      <summary className="planet-production-breakdown-summary" id={sectionId}>
        Production breakdown
      </summary>
      <div className="planet-production-breakdown-body" aria-labelledby={sectionId}>
        <p className="planet-production-breakdown-hint">
          Per-cycle output for this throne world — {LORE.resourceLabels.minerals},{' '}
          {LORE.resourceLabels.energy}, {LORE.resourceLabels.food}, sovereign marks, and{' '}
          {LORE.resourceLabels.alloys}.
        </p>
        <div className="planet-production-breakdown-lines">
          {breakdown.lines.map((line, index) => (
            <BreakdownRow key={`${line.kind}-${line.label}-${index}`} line={line} />
          ))}
        </div>
      </div>
    </details>
  )
}