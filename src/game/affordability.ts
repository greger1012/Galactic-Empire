import { LORE } from './lore'
import type { ResourceType, Resources } from './types'

export const RESOURCE_TYPES: ResourceType[] = ['minerals', 'energy', 'food', 'credits']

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

export function isAffordable(current: Resources, cost: Resources): boolean {
  return getResourceShortfalls(current, cost).length === 0
}
