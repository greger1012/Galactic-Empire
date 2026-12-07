import { useId, useMemo, type ReactNode } from 'react'
import {
  RESOURCE_TYPES,
  formatAffordabilityHint,
  getResourceShortfalls,
  isAffordable,
} from '../game/affordability'
import {
  DEFAULT_STRATEGIC_RESERVE_FLOORS,
  appendReserveSpendHint,
  formatReserveSpendWarnings,
  getReserveSpendWarnings,
} from '../game/strategicReserves'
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
  ratesPerCycle?: ProductionRates,
  strategicReserveFloors: Resources = DEFAULT_STRATEGIC_RESERVE_FLOORS
) {
  return useMemo(() => {
    const shortfalls = getResourceShortfalls(current, cost)
    const affordabilityHint = formatAffordabilityHint(current, cost, ratesPerCycle)
    const reserveHint = formatReserveSpendWarnings(
      getReserveSpendWarnings(current, cost, strategicReserveFloors)
    )
    const hint = appendReserveSpendHint(affordabilityHint, reserveHint)
    const shortResources = new Set(shortfalls.map((s) => s.resource))
    return {
      affordable: isAffordable(current, cost),
      hint,
      reserveHint,
      shortResources,
    }
  }, [current, cost, ratesPerCycle, strategicReserveFloors])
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
  strategicReserveFloors = DEFAULT_STRATEGIC_RESERVE_FLOORS,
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
  strategicReserveFloors?: Resources
}) {
  const hintId = useId()
  const { affordable, hint, reserveHint, shortResources } = useResourceAffordability(
    resources,
    cost,
    ratesPerCycle,
    strategicReserveFloors
  )
  const displayHint = blockHint ? appendReserveSpendHint(blockHint, reserveHint) : hint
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
