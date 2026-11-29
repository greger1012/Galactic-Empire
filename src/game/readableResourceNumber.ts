const COMPACT_THRESHOLD = 10_000

const COMPACT_TIERS = [
  { divisor: 1_000_000_000, suffix: 'B' },
  { divisor: 1_000_000, suffix: 'M' },
  { divisor: 1_000, suffix: 'k' },
] as const

function formatGroupedInteger(value: number): string {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
    useGrouping: true,
  }).format(value)
}

function formatCompactMagnitude(absFloored: number): string {
  for (const { divisor, suffix } of COMPACT_TIERS) {
    if (absFloored >= divisor) {
      const scaled = absFloored / divisor
      const tenths = Math.floor(scaled * 10)
      const whole = Math.floor(tenths / 10)
      const fractionDigit = tenths % 10
      if (fractionDigit === 0) {
        return `${whole}${suffix}`
      }
      return `${whole}.${fractionDigit}${suffix}`
    }
  }
  return formatGroupedInteger(absFloored)
}

function formatReadableMagnitude(absFloored: number): string {
  if (absFloored < COMPACT_THRESHOLD) {
    return formatGroupedInteger(absFloored)
  }
  return formatCompactMagnitude(absFloored)
}

/** Floored resource amount for the top bar (grouped below 10k, compact k/M/B at or above). */
export function formatReadableResourceNumber(value: number): string {
  if (!Number.isFinite(value)) {
    return '0'
  }
  const floored = Math.floor(value)
  if (floored === 0) {
    return '0'
  }
  const sign = floored < 0 ? '-' : ''
  return sign + formatReadableMagnitude(Math.abs(floored))
}

/** Signed per-cycle delta for the resource bar; keeps +/- prefix (rounded like legacy HUD). */
export function formatReadableResourceDelta(net: number): string {
  if (!Number.isFinite(net)) {
    return '0'
  }
  const rounded = Math.round(net)
  if (rounded === 0) {
    return '0'
  }
  const magnitude = formatReadableMagnitude(Math.abs(rounded))
  return rounded > 0 ? `+${magnitude}` : `-${magnitude}`
}