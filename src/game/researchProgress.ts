/** Percent of insight accrued toward a tech's cost, capped at 100. */
export function getResearchProgressPercent(progress: number, cost: number): number {
  if (cost <= 0) return 0
  return Math.min(100, (progress / cost) * 100)
}

/** Cycles until research completes at the given rate; null when rate is zero or negative. */
export function getCyclesUntilResearchComplete(
  progress: number,
  cost: number,
  ratePerCycle: number
): number | null {
  const remaining = cost - progress
  if (remaining <= 0) return 0
  if (ratePerCycle <= 0) return null
  return Math.ceil(remaining / ratePerCycle)
}

/** Affordability-style ETA fragment; null when no estimate is available. */
export function formatResearchCyclesEta(cycles: number | null): string | null {
  if (cycles === null) return null
  return `~${cycles} cycle${cycles === 1 ? '' : 's'} left`
}