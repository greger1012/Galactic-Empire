import { useId, useMemo, type ReactNode } from 'react'
import {
  RESOURCE_TYPES,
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
  alloys: '🔩',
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
  return (
    <span className="cost">
      {RESOURCE_TYPES.map((resource) => {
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
  blockHint,
  onClick,
  label,
  children,
}: {
  cost: Resources
  resources: Resources
  ratesPerCycle?: ProductionRates
  className: string
  disabled?: boolean
  /** When set, the button is disabled and this hint is shown instead of resource shortfalls. */
  blockHint?: string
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
  const displayHint = blockHint || hint
  const a11y = affordButtonA11y(displayHint, hintId)
  const blocked = Boolean(blockHint)
  const isDisabled = disabled ?? (blocked || !affordable)

  return (
    <button
      type="button"
      className={className}
      disabled={isDisabled}
      onClick={onClick}
      {...a11y}
    >
      {children ?? <ResourceCostLine cost={cost} shortResources={shortResources} />}
      <AffordabilityHint hint={displayHint} id={hintId} />
      {label}
    </button>
  )
}
