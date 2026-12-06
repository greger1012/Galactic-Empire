import { LEDGER_RESOURCES } from '../game/economyLedger'
import {
  buildSparklinePoints,
  ledgerHistoryMetricSeries,
  ledgerHistoryResourceSeries,
  sparklinePolyline,
  summarizeHistoryWindow,
  type LedgerHistoryState,
} from '../game/ledgerHistory'
import { LORE } from '../game/lore'
import { formatReadableResourceDelta, formatReadableResourceNumber } from '../game/readableResourceNumber'
import type { ResourceType } from '../game/types'

const RESOURCE_ICONS: Record<ResourceType, string> = {
  minerals: '⛏️',
  energy: '⚡',
  food: '🌾',
  credits: '⚜️',
  alloys: '🔩',
}

const SPARK_WIDTH = 120
const SPARK_HEIGHT = 36

function formatMetricValue(value: number): string {
  return value.toFixed(1).replace(/\.0$/, '')
}

function formatMetricDelta(delta: number): string {
  const sign = delta >= 0 ? '+' : ''
  return `${sign}${formatMetricValue(delta)}`
}

function HistorySparkline({
  values,
  title,
  testId,
  summaryLabel,
}: {
  values: number[]
  title: string
  testId: string
  summaryLabel: string
}) {
  const summary = summarizeHistoryWindow(values)
  const points = buildSparklinePoints(values, SPARK_WIDTH, SPARK_HEIGHT)
  const polyline = sparklinePolyline(points)
  const ariaLabel = summary.hasData
    ? `${title}: latest ${summaryLabel} ${formatMetricValue(summary.latest)}, change over window ${formatMetricDelta(summary.change)}`
    : `${title}: no data yet`

  return (
    <div className="imperial-ledger-history-card" data-testid={testId}>
      <div className="imperial-ledger-history-card-head">
        <h4 className="imperial-ledger-history-card-title">{title}</h4>
        {summary.hasData && (
          <p className="imperial-ledger-history-card-summary">
            <span className="imperial-ledger-history-latest">
              {summaryLabel ? `Latest ${summaryLabel}: ` : 'Latest: '}
              <strong>{formatMetricValue(summary.latest)}</strong>
            </span>
            <span className="imperial-ledger-history-change">
              Window Δ {formatMetricDelta(summary.change)}
            </span>
          </p>
        )}
      </div>
      <svg
        className="imperial-ledger-history-spark"
        width={SPARK_WIDTH}
        height={SPARK_HEIGHT}
        viewBox={`0 0 ${SPARK_WIDTH} ${SPARK_HEIGHT}`}
        role="img"
        aria-label={ariaLabel}
      >
        <title>{ariaLabel}</title>
        {points.length > 1 && (
          <polyline
            className="imperial-ledger-history-line"
            fill="none"
            points={polyline}
          />
        )}
        {points.length === 1 && (
          <circle
            className="imperial-ledger-history-dot"
            cx={points[0].x}
            cy={points[0].y}
            r={3}
          />
        )}
      </svg>
    </div>
  )
}

function ResourceHistoryCard({
  resource,
  history,
}: {
  resource: ResourceType
  history: LedgerHistoryState
}) {
  const values = ledgerHistoryResourceSeries(history, resource)
  const summary = summarizeHistoryWindow(values)
  const title = LORE.resourceLabels[resource]
  const points = buildSparklinePoints(values, SPARK_WIDTH, SPARK_HEIGHT)
  const polyline = sparklinePolyline(points)
  const ariaLabel = summary.hasData
    ? `${title} stockpile: latest ${formatReadableResourceNumber(summary.latest)}, change over window ${formatReadableResourceDelta(summary.change)}`
    : `${title} stockpile: no data yet`

  return (
    <div
      className="imperial-ledger-history-card"
      data-testid={`imperial-ledger-history-${resource}`}
    >
      <div className="imperial-ledger-history-card-head">
        <h4 className="imperial-ledger-history-card-title">
          <span aria-hidden="true">{RESOURCE_ICONS[resource]}</span> {title}
        </h4>
        {summary.hasData && (
          <p className="imperial-ledger-history-card-summary">
            <span className="imperial-ledger-history-latest">
              Latest: <strong>{formatReadableResourceNumber(summary.latest)}</strong>
            </span>
            <span className="imperial-ledger-history-change">
              Window Δ {formatReadableResourceDelta(summary.change)}
            </span>
          </p>
        )}
      </div>
      <svg
        className="imperial-ledger-history-spark"
        width={SPARK_WIDTH}
        height={SPARK_HEIGHT}
        viewBox={`0 0 ${SPARK_WIDTH} ${SPARK_HEIGHT}`}
        role="img"
        aria-label={ariaLabel}
      >
        <title>{ariaLabel}</title>
        {points.length > 1 && (
          <polyline
            className="imperial-ledger-history-line"
            fill="none"
            points={polyline}
          />
        )}
        {points.length === 1 && (
          <circle
            className="imperial-ledger-history-dot"
            cx={points[0].x}
            cy={points[0].y}
            r={3}
          />
        )}
      </svg>
    </div>
  )
}

export interface ImperialLedgerHistorySectionProps {
  history: LedgerHistoryState
}

export function ImperialLedgerHistorySection({ history }: ImperialLedgerHistorySectionProps) {
  const hasSamples = history.samples.length > 0
  const contentmentValues = ledgerHistoryMetricSeries(history, 'averageContentment')
  const wearinessValues = ledgerHistoryMetricSeries(history, 'warWeariness')

  return (
    <section
      className="imperial-ledger-history"
      aria-labelledby="imperial-ledger-history-title"
      data-testid="imperial-ledger-history"
    >
      <h3 id="imperial-ledger-history-title">Recent history</h3>
      <p className="imperial-ledger-history-note">
        Last {history.samples.length || 0} completed mandate cycles (up to 30).
      </p>
      {!hasSamples ? (
        <p className="imperial-ledger-history-empty" data-testid="imperial-ledger-history-empty">
          No completed cycles yet — advance the mandate clock to populate stockpile and morale trends.
        </p>
      ) : (
        <div className="imperial-ledger-history-grid">
          {LEDGER_RESOURCES.map((resource) => (
            <ResourceHistoryCard key={resource} resource={resource} history={history} />
          ))}
          <HistorySparkline
            values={contentmentValues}
            title="Average contentment"
            testId="imperial-ledger-history-contentment"
            summaryLabel=""
          />
          <HistorySparkline
            values={wearinessValues}
            title="War weariness"
            testId="imperial-ledger-history-weariness"
            summaryLabel=""
          />
        </div>
      )}
    </section>
  )
}