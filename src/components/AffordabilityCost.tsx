import { useId, useMemo, type ReactNode } from 'react'
import {
  formatAffordabilityHint,
  getResourceShortfalls,
  isAffordable,
} from '../game/affordability'
import type { ProductionRates, ResourceType, Resources } from '../game/types'

const RESOURCE_ICONS: Record<ResourceType, string> = {
  minerals: '⛏️',
  energy: '⚡',
  food: '🌾',
  credits: '⚜️',
}

export function useResourceAffordability(
  current: Resources,
  cost: Resources,
  ratesPerCycle?: ProductionRates
) {
  return useMemo(() => {
    const shortfalls = getResourceShortfalls(current, cost)
    const hint = formatAffordabilityHint(current, cost, ratesPerCycle)
    const shortResources = new Set(shortfalls.map((s) => s.resource))
    return {
      affordable: isAffordable(current, cost),
      hint,
      shortResources,
    }
  }, [current, cost, ratesPerCycle])
}

export function ResourceCostLine({
  cost,
  shortResources,
}: {
  cost: Resources
  shortResources: Set<ResourceType>
}) {
  const parts: ResourceType[] = ['minerals', 'energy', 'food', 'credits']
  return (
    <span className="cost">
      {parts.map((resource) => {
        const amount = cost[resource]
        if (amount <= 0) return null
        const short = shortResources.has(resource)
        return (
          <span key={resource} className={short ? 'cost-item cost-item--short' : 'cost-item'}>
            {RESOURCE_ICONS[resource]}
            {amount}
          </span>
        )
      })}
    </span>
  )
}

export function AffordabilityHint({ hint, id }: { hint: string; id: string }) {
  if (!hint) return null
  return (
    <span id={id} className="cost-shortfall" role="status" data-testid="cost-shortfall-hint">
      {hint}
    </span>
  )
}

export function affordButtonA11y(hint: string, hintId: string) {
  return {
    title: hint || undefined,
    'aria-describedby': hint ? hintId : undefined,
  }
}

export function AffordabilityCostButton({
  cost,
  resources,
  ratesPerCycle,
  className,
  disabled,
  onClick,
  label,
  children,
}: {
  cost: Resources
  resources: Resources
  ratesPerCycle?: ProductionRates
  className: string
  disabled?: boolean
  onClick: () => void
  label: string
  children?: ReactNode
}) {
  const hintId = useId()
  const { affordable, hint, shortResources } = useResourceAffordability(
    resources,
    cost,
    ratesPerCycle
  )
  const a11y = affordButtonA11y(hint, hintId)

  return (
    <button
      type="button"
      className={className}
      disabled={disabled ?? !affordable}
      onClick={onClick}
      {...a11y}
    >
      {children ?? <ResourceCostLine cost={cost} shortResources={shortResources} />}
      <AffordabilityHint hint={hint} id={hintId} />
      {label}
    </button>
  )
}
