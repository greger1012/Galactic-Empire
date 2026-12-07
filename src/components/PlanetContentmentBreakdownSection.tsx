import { useId, useMemo } from 'react'
import { buildContentmentEnemyContext } from '../game/contentment'
import { breadAndCircusesAffordable } from '../game/edicts'
import {
  buildPlanetContentmentBreakdown,
  formatContentmentBreakdownAmount,
  resolveImperialEdictForBreakdown,
  type PlanetContentmentBreakdownFactor,
} from '../game/planetContentmentBreakdown'
import { resolveWarWeariness } from '../game/warWeariness'
import { processLoanCyclePayment } from '../game/treasuryLoans'
import { useEconomyCycleSnapshot, useGameStore, useTechModifiers } from '../store/gameStore'

function trendLabel(trend: 'rising' | 'falling' | 'steady'): string {
  if (trend === 'rising') return 'Rising'
  if (trend === 'falling') return 'Falling'
  return 'Steady'
}

function contributionClass(contribution: number, kind: PlanetContentmentBreakdownFactor['kind']): string {
  if (kind === 'subtotal') return 'planet-contentment-row--subtotal'
  if (contribution > 0) return 'planet-contentment-row--positive'
  if (contribution < 0) return 'planet-contentment-row--negative'
  return 'planet-contentment-row--neutral'
}

function ContributionValue({
  line,
}: {
  line: PlanetContentmentBreakdownFactor
}) {
  if (line.kind === 'subtotal' && line.id === 'target-total') {
    return <span className="planet-contentment-value">{line.contribution}/100</span>
  }
  const formatted = formatContentmentBreakdownAmount(line.contribution)
  const signPrefix =
    line.contribution > 0 ? '▲ ' : line.contribution < 0 ? '▼ ' : '◆ '
  return (
    <span className="planet-contentment-value">
      {line.kind !== 'subtotal' && formatted !== '—' ? signPrefix : null}
      {line.kind === 'subtotal' ? formatted === '—' ? '0' : formatted : formatted}
    </span>
  )
}

function BreakdownRow({ line }: { line: PlanetContentmentBreakdownFactor }) {
  if (line.kind !== 'subtotal' && Math.abs(line.contribution) < 1e-9) {
    return null
  }
  const rowClass = [
    'planet-contentment-row',
    contributionClass(line.contribution, line.kind),
  ].join(' ')
  return (
    <div className={rowClass} data-testid={`contentment-breakdown-${line.kind}-${line.id}`}>
      <span className="planet-contentment-label">
        {line.label}
        <span className="planet-contentment-reason"> — {line.reason}</span>
      </span>
      <ContributionValue line={line} />
    </div>
  )
}

export function PlanetContentmentBreakdownSection({ planetId }: { planetId: string }) {
  const sectionId = useId()
  const planets = useGameStore((s) => s.planets)
  const resources = useGameStore((s) => s.resources)
  const titheRate = useGameStore((s) => s.titheRate)
  const imperialEdict = resolveImperialEdictForBreakdown(useGameStore((s) => s.imperialEdict))
  const treasuryLoan = useGameStore((s) => s.treasuryLoan)
  const warWeariness = useGameStore((s) => s.warWeariness)
  const treasuryDefaultContentmentCycles = useGameStore((s) => s.treasuryDefaultContentmentCycles)
  const mods = useTechModifiers()
  const snapshot = useEconomyCycleSnapshot()

  const planet = useMemo(
    () => planets.find((candidate) => candidate.id === planetId),
    [planets, planetId]
  )

  const breakdown = useMemo(() => {
    if (!planet || planet.owner !== 'player') return null

    const net = snapshot.net
    const creditsAfterPlanetCycle = resources.credits + net.credits
    const loanResult = treasuryLoan
      ? processLoanCyclePayment(treasuryLoan, creditsAfterPlanetCycle)
      : null
    const empireNetCredits = net.credits - (loanResult?.ledgerCreditConsumption ?? 0)
    const creditsAfterLoan = loanResult?.creditsAfter ?? creditsAfterPlanetCycle

    const ctx = {
      planets,
      empireNetFood: net.food,
      empireNetCredits,
      mods,
      titheRate,
      imperialEdict,
      breadAndCircusesActive:
        imperialEdict !== 'bread-and-circuses' ||
        breadAndCircusesAffordable(creditsAfterLoan),
      treasuryDefaultContentmentCycles,
      warWeariness: resolveWarWeariness({ warWeariness }),
      ...buildContentmentEnemyContext(planets),
    }

    return buildPlanetContentmentBreakdown({ planet, ctx })
  }, [
    planet,
    planets,
    snapshot,
    resources.credits,
    treasuryLoan,
    mods,
    titheRate,
    imperialEdict,
    treasuryDefaultContentmentCycles,
    warWeariness,
  ])

  if (!breakdown) return null

  const targetLines = breakdown.targetFactors.filter((line) => line.kind !== 'subtotal')
  const cycleLines = breakdown.cycleFactors.filter((line) => line.kind !== 'subtotal')

  return (
    <details className="planet-contentment-breakdown" data-testid="planet-contentment-breakdown">
      <summary
        className="planet-contentment-breakdown-summary"
        id={sectionId}
        aria-label={`Contentment breakdown. Current ${breakdown.current} of 100, drift target ${breakdown.target}. Trend ${trendLabel(breakdown.trend)}.`}
      >
        Contentment breakdown
        <span className="planet-contentment-breakdown-trend" data-testid="contentment-breakdown-trend">
          ({trendLabel(breakdown.trend)})
        </span>
      </summary>
      <div className="planet-contentment-breakdown-body" aria-labelledby={sectionId}>
        <p className="planet-contentment-breakdown-hint">
          Current {breakdown.current}/100 · drift target {breakdown.target}/100 ·{' '}
          {trendLabel(breakdown.trend)} {formatContentmentBreakdownAmount(breakdown.cycleChange)}{' '}
          this cycle. ▲ raises, ▼ lowers, ◆ neutral.
        </p>
        <div
          className="planet-contentment-breakdown-lines"
          role="list"
          aria-label="Contentment drift target factors"
        >
          {targetLines.map((line) => (
            <div key={`target-${line.id}`} role="listitem">
              <BreakdownRow line={line} />
            </div>
          ))}
          {breakdown.targetFactors
            .filter((line) => line.kind === 'subtotal')
            .map((line) => (
              <BreakdownRow key={`target-${line.id}`} line={line} />
            ))}
        </div>
        <div
          className="planet-contentment-breakdown-lines planet-contentment-breakdown-lines--cycle"
          role="list"
          aria-label="Contentment change this cycle"
        >
          {cycleLines.map((line) => (
            <div key={`cycle-${line.id}`} role="listitem">
              <BreakdownRow line={line} />
            </div>
          ))}
          {breakdown.cycleFactors
            .filter((line) => line.kind === 'subtotal')
            .map((line) => (
              <BreakdownRow key={`cycle-${line.id}`} line={line} />
            ))}
        </div>
        {breakdown.thresholdNote && (
          <p
            className="planet-contentment-threshold-note"
            data-testid="contentment-threshold-note"
            role="note"
          >
            {breakdown.thresholdNote}
          </p>
        )}
      </div>
    </details>
  )
}