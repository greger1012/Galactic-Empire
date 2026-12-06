import { resolvePlanetContentment } from './contentment'
import { LEDGER_RESOURCES } from './economyLedger'
import { normalizeWarWeariness } from './warWeariness'
import type { Planet, ResourceType, Resources } from './types'

export const LEDGER_HISTORY_MAX_SAMPLES = 30

export type LedgerHistorySample = {
  stockpile: Resources
  averageContentment: number
  warWeariness: number
}

export type LedgerHistoryState = {
  samples: LedgerHistorySample[]
}

export function createEmptyLedgerHistory(): LedgerHistoryState {
  return { samples: [] }
}

export function computeAveragePlayerContentment(planets: Planet[]): number {
  const playerWorlds = planets.filter((planet) => planet.owner === 'player')
  if (playerWorlds.length === 0) return 0
  const total = playerWorlds.reduce((sum, planet) => sum + resolvePlanetContentment(planet), 0)
  return total / playerWorlds.length
}

export type LedgerHistoryTickInput = {
  resources: Resources
  planets: Planet[]
  warWeariness?: number
}

/** Append one end-of-cycle sample and drop the oldest when over the cap. */
export function recordLedgerHistorySample(
  history: LedgerHistoryState,
  input: LedgerHistoryTickInput
): LedgerHistoryState {
  const sample: LedgerHistorySample = {
    stockpile: { ...input.resources },
    averageContentment: computeAveragePlayerContentment(input.planets),
    warWeariness: normalizeWarWeariness(input.warWeariness),
  }
  const samples = [...history.samples, sample]
  if (samples.length <= LEDGER_HISTORY_MAX_SAMPLES) {
    return { samples }
  }
  return { samples: samples.slice(samples.length - LEDGER_HISTORY_MAX_SAMPLES) }
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function normalizeResourcesStockpile(value: unknown): Resources | null {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Partial<Resources>
  const stockpile: Resources = {
    minerals: 0,
    energy: 0,
    food: 0,
    credits: 0,
    alloys: 0,
  }
  for (const resource of LEDGER_RESOURCES) {
    const amount = record[resource]
    if (!isFiniteNumber(amount)) return null
    stockpile[resource] = amount
  }
  return stockpile
}

function normalizeSample(value: unknown): LedgerHistorySample | null {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  const stockpile = normalizeResourcesStockpile(record.stockpile ?? record.resources)
  if (!stockpile) return null
  if (!isFiniteNumber(record.averageContentment) || !isFiniteNumber(record.warWeariness)) {
    return null
  }
  return {
    stockpile,
    averageContentment: record.averageContentment,
    warWeariness: normalizeWarWeariness(record.warWeariness),
  }
}

/** Coerce persisted history; older saves without the field become empty. */
export function normalizeLedgerHistory(value: unknown): LedgerHistoryState {
  if (value == null) return createEmptyLedgerHistory()
  if (typeof value !== 'object' || Array.isArray(value)) return createEmptyLedgerHistory()
  const record = value as Record<string, unknown>
  if (!Array.isArray(record.samples)) return createEmptyLedgerHistory()
  const samples = record.samples
    .map((entry) => normalizeSample(entry))
    .filter((entry): entry is LedgerHistorySample => entry != null)
    .slice(-LEDGER_HISTORY_MAX_SAMPLES)
  return { samples }
}

export function ledgerHistoryResourceSeries(
  history: LedgerHistoryState,
  resource: ResourceType
): number[] {
  return history.samples.map((sample) => sample.stockpile[resource])
}

export function ledgerHistoryMetricSeries(
  history: LedgerHistoryState,
  metric: 'averageContentment' | 'warWeariness'
): number[] {
  return history.samples.map((sample) => sample[metric])
}

export type LedgerHistoryWindowSummary = {
  latest: number
  change: number
  hasData: boolean
}

export function summarizeHistoryWindow(values: number[]): LedgerHistoryWindowSummary {
  if (values.length === 0) {
    return { latest: 0, change: 0, hasData: false }
  }
  const latest = values[values.length - 1]
  const first = values[0]
  return { latest, change: latest - first, hasData: true }
}

export type SparklinePoint = { x: number; y: number }

/** Normalized polyline points for inline SVG (viewBox 0 0 width height). */
export function buildSparklinePoints(
  values: number[],
  width: number,
  height: number,
  padding = 2
): SparklinePoint[] {
  if (values.length === 0) return []
  const innerWidth = Math.max(1, width - padding * 2)
  const innerHeight = Math.max(1, height - padding * 2)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1

  return values.map((value, index) => {
    const x =
      values.length === 1
        ? padding + innerWidth / 2
        : padding + (index / (values.length - 1)) * innerWidth
    const y = padding + innerHeight - ((value - min) / span) * innerHeight
    return { x, y }
  })
}

export function sparklinePolyline(points: SparklinePoint[]): string {
  return points.map((point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(' ')
}