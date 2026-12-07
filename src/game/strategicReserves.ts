import { LEDGER_RESOURCES } from './economyLedger'
import { formatReadableResourceNumber } from './readableResourceNumber'
import type { ResourceType, Resources } from './types'

export const DEFAULT_STRATEGIC_RESERVE_FLOORS: Resources = {
  minerals: 0,
  energy: 0,
  food: 0,
  credits: 0,
  alloys: 0,
}

export function normalizeStrategicReserveFloors(value: unknown): Resources {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) {
    return { ...DEFAULT_STRATEGIC_RESERVE_FLOORS }
  }
  const record = value as Partial<Resources>
  const normalized = { ...DEFAULT_STRATEGIC_RESERVE_FLOORS }
  for (const resource of LEDGER_RESOURCES) {
    const entry = record[resource]
    if (typeof entry === 'number' && Number.isFinite(entry) && entry >= 0) {
      normalized[resource] = Math.floor(entry)
    }
  }
  return normalized
}

export function validateStrategicReserveFloors(value: unknown): boolean {
  if (value === undefined) return true
  const normalized = normalizeStrategicReserveFloors(value)
  if (value == null || typeof value !== 'object' || Array.isArray(value)) {
    return false
  }
  const record = value as Record<string, unknown>
  for (const key of Object.keys(record)) {
    if (!LEDGER_RESOURCES.includes(key as ResourceType)) return false
    const entry = record[key]
    if (typeof entry !== 'number' || !Number.isFinite(entry) || entry < 0) return false
    if (Math.floor(entry) !== entry) return false
  }
  return LEDGER_RESOURCES.every((resource) => normalized[resource] === record[resource])
}

export function stockpileAfterSpend(current: Resources, cost: Resources): Resources {
  const next: Resources = { ...current }
  for (const resource of LEDGER_RESOURCES) {
    const spend = cost[resource] ?? 0
    if (spend > 0) {
      next[resource] = (current[resource] ?? 0) - spend
    }
  }
  return next
}

export interface ReserveSpendWarning {
  resource: ResourceType
  before: number
  after: number
  floor: number
}

export function getReserveSpendWarnings(
  current: Resources,
  cost: Resources,
  floors: Resources
): ReserveSpendWarning[] {
  const warnings: ReserveSpendWarning[] = []
  for (const resource of LEDGER_RESOURCES) {
    const floor = floors[resource] ?? 0
    if (floor <= 0) continue
    const spend = cost[resource] ?? 0
    if (spend <= 0) continue
    const before = current[resource] ?? 0
    const after = before - spend
    if (after < floor) {
      warnings.push({ resource, before, after, floor })
    }
  }
  return warnings
}

export function formatReserveSpendWarning(warning: ReserveSpendWarning): string {
  const { resource, before, after, floor } = warning
  return `Dips ${resource} below reserve (${formatReadableResourceNumber(before)} → ${formatReadableResourceNumber(after)}, floor ${formatReadableResourceNumber(floor)})`
}

export function formatReserveSpendWarnings(warnings: ReserveSpendWarning[]): string {
  if (warnings.length === 0) return ''
  return warnings.map(formatReserveSpendWarning).join('; ')
}

export function isStockpileBelowReserve(
  amount: number,
  resource: ResourceType,
  floors: Resources
): boolean {
  const floor = floors[resource] ?? 0
  return floor > 0 && amount < floor
}

export function appendReserveSpendHint(baseHint: string, reserveHint: string): string {
  if (!reserveHint) return baseHint
  if (!baseHint) return reserveHint
  return `${baseHint}; ${reserveHint}`
}