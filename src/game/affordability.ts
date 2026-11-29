import { LORE } from './lore'
import type { ProductionRates, ResourceType, Resources } from './types'

export const RESOURCE_TYPES: ResourceType[] = ['minerals', 'energy', 'food', 'credits', 'alloys']

export interface ResourceShortfall {
  resource: ResourceType
  missing: number
}

/** Pure shortfall check: which resource keys in `cost` exceed `current`. */
export function getResourceShortfalls(
  current: Resources,
  cost: Resources
): ResourceShortfall[] {
  const shortfalls: ResourceShortfall[] = []
  for (const resource of RESOURCE_TYPES) {
    const need = cost[resource] ?? 0
    if (need <= 0) continue
    const have = current[resource] ?? 0
    if (have < need) {
      shortfalls.push({ resource, missing: Math.ceil(need - have) })
    }
  }
  return shortfalls
}

export function formatShortfallHint(shortfalls: ResourceShortfall[]): string {
  if (shortfalls.length === 0) return ''
  return shortfalls
    .map(({ resource, missing }) => {
      const name = LORE.resourceLabels[resource]
      return `Need ${missing} more ${name}`
    })
    .join(', ')
}

/** Max cycles until affordable at given net production; null if any short resource does not grow. */
export function getCyclesUntilAffordable(
  current: Resources,
  cost: Resources,
  ratesPerCycle: ProductionRates
): number | null {
  const shortfalls = getResourceShortfalls(current, cost)
  if (shortfalls.length === 0) return 0

  let maxCycles = 0
  for (const { resource, missing } of shortfalls) {
    const rate = ratesPerCycle[resource] ?? 0
    if (rate <= 0) return null
    maxCycles = Math.max(maxCycles, Math.ceil(missing / rate))
  }
  return maxCycles
}

function appendShortfallEta(base: string, cycles: number | null): string {
  if (!base) return ''
  if (cycles === null) return `${base} (not increasing)`
  return `${base} (~${cycles} cycle${cycles === 1 ? '' : 's'})`
}

export function formatAffordabilityHint(
  current: Resources,
  cost: Resources,
  ratesPerCycle?: ProductionRates
): string {
  const shortfalls = getResourceShortfalls(current, cost)
  const base = formatShortfallHint(shortfalls)
  if (!base || ratesPerCycle === undefined) return base
  return appendShortfallEta(base, getCyclesUntilAffordable(current, cost, ratesPerCycle))
}

export function isAffordable(current: Resources, cost: Resources): boolean {
  return getResourceShortfalls(current, cost).length === 0
}
