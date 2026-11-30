import { createEvent, getTotalShips } from './engine'
import type { ContentmentFactor } from './contentment'
import type { Fleet, GameEvent } from './types'

export const WAR_WEARINESS_MIN = 0
export const WAR_WEARINESS_MAX = 100

/** Populace drift penalty begins above this weariness. */
export const WAR_WEARINESS_CONTENTMENT_THRESHOLD = 40
/** Chronicle line when weariness crosses this band. */
export const WAR_WEARINESS_HIGH_THRESHOLD = 70

export const WAR_WEARINESS_ASSAULT_LAUNCH_GAIN = 4
export const WAR_WEARINESS_FAILED_ASSAULT_GAIN = 6
export const WAR_WEARINESS_PER_HULL_LOST = 1
export const WAR_WEARINESS_HULL_LOSS_GAIN_CAP = 8
export const WAR_WEARINESS_RAID_BREACH_GAIN = 5

export const WAR_WEARINESS_DECAY_PER_QUIET_CYCLE = 1
export const WAR_WEARINESS_QUIET_CYCLES_FOR_FAST_DECAY = 5
export const WAR_WEARINESS_FAST_DECAY_PER_CYCLE = 2

export const WAR_WEARINESS_CONTENTMENT_PENALTY_MAX = 4
export const WAR_WEARINESS_FACTOR_LABEL = 'War weariness'

const WEARINESS_FACTOR_ID = 'war-weariness'

export interface WarWearinessFields {
  warWeariness?: number
  warWearinessQuietCycles?: number
}

export function clampWarWeariness(value: number): number {
  return Math.min(WAR_WEARINESS_MAX, Math.max(WAR_WEARINESS_MIN, Math.round(value)))
}

export function normalizeWarWeariness(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  return clampWarWeariness(value)
}

export function normalizeWarWearinessQuietCycles(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  return Math.max(0, Math.floor(value))
}

export function resolveWarWeariness(state: WarWearinessFields): number {
  return clampWarWeariness(state.warWeariness ?? 0)
}

export function resolveWarWearinessQuietCycles(state: WarWearinessFields): number {
  return normalizeWarWearinessQuietCycles(state.warWearinessQuietCycles)
}

export function riseWarWeariness(current: number, amount: number): number {
  if (amount === 0) return clampWarWeariness(current)
  return clampWarWeariness(current + amount)
}

export function countFleetHullLoss(before: Fleet, after: Fleet): number {
  return Math.max(0, getTotalShips(before) - getTotalShips(after))
}

export function hullLossWearinessGain(hullsLost: number): number {
  if (hullsLost <= 0) return 0
  return Math.min(WAR_WEARINESS_HULL_LOSS_GAIN_CAP, hullsLost * WAR_WEARINESS_PER_HULL_LOST)
}

export function applyAssaultLaunchWeariness(state: WarWearinessFields): {
  warWeariness: number
  warWearinessQuietCycles: number
  events: GameEvent[]
} {
  const previous = resolveWarWeariness(state)
  const next = riseWarWeariness(previous, WAR_WEARINESS_ASSAULT_LAUNCH_GAIN)
  return {
    warWeariness: next,
    warWearinessQuietCycles: 0,
    events: warWearinessThresholdEvents(previous, next),
  }
}

export function applyFailedAssaultWeariness(state: WarWearinessFields): {
  warWeariness: number
  events: GameEvent[]
} {
  const previous = resolveWarWeariness(state)
  const next = riseWarWeariness(previous, WAR_WEARINESS_FAILED_ASSAULT_GAIN)
  return {
    warWeariness: next,
    events: warWearinessThresholdEvents(previous, next),
  }
}

export function applyHullLossWeariness(
  state: WarWearinessFields,
  before: Fleet,
  after: Fleet
): { warWeariness: number; events: GameEvent[] } {
  const gain = hullLossWearinessGain(countFleetHullLoss(before, after))
  if (gain <= 0) return { warWeariness: resolveWarWeariness(state), events: [] }
  const previous = resolveWarWeariness(state)
  const next = riseWarWeariness(previous, gain)
  return {
    warWeariness: next,
    events: warWearinessThresholdEvents(previous, next),
  }
}

export function applyRaidBreachWeariness(state: WarWearinessFields): {
  warWeariness: number
  events: GameEvent[]
} {
  const previous = resolveWarWeariness(state)
  const next = riseWarWeariness(previous, WAR_WEARINESS_RAID_BREACH_GAIN)
  return {
    warWeariness: next,
    events: warWearinessThresholdEvents(previous, next),
  }
}

export function tickWarWearinessDecay(state: WarWearinessFields): {
  warWeariness: number
  warWearinessQuietCycles: number
  events: GameEvent[]
} {
  const quiet = resolveWarWearinessQuietCycles(state) + 1
  const decay =
    quiet >= WAR_WEARINESS_QUIET_CYCLES_FOR_FAST_DECAY
      ? WAR_WEARINESS_FAST_DECAY_PER_CYCLE
      : WAR_WEARINESS_DECAY_PER_QUIET_CYCLE
  const previous = resolveWarWeariness(state)
  const next = riseWarWeariness(previous, -decay)
  return {
    warWeariness: next,
    warWearinessQuietCycles: quiet,
    events: warWearinessThresholdEvents(previous, next),
  }
}

export function warWearinessContentmentPenalty(weariness: number): number {
  if (weariness < WAR_WEARINESS_CONTENTMENT_THRESHOLD) return 0
  const span = WAR_WEARINESS_MAX - WAR_WEARINESS_CONTENTMENT_THRESHOLD
  const ratio = (weariness - WAR_WEARINESS_CONTENTMENT_THRESHOLD) / span
  return -Math.min(
    WAR_WEARINESS_CONTENTMENT_PENALTY_MAX,
    Math.round(ratio * WAR_WEARINESS_CONTENTMENT_PENALTY_MAX)
  )
}

export function warWearinessContentmentFactor(
  weariness: number | undefined
): ContentmentFactor | null {
  const penalty = warWearinessContentmentPenalty(weariness ?? 0)
  if (penalty === 0) return null
  return {
    id: WEARINESS_FACTOR_ID,
    label: WAR_WEARINESS_FACTOR_LABEL,
    delta: penalty,
  }
}

export function warWearinessTrendLabel(quietCycles: number): string {
  if (quietCycles <= 1) return 'Rising — recent void campaigns'
  if (quietCycles < WAR_WEARINESS_QUIET_CYCLES_FOR_FAST_DECAY) return 'Easing slowly'
  return 'Fading — commons welcome the respite'
}

export function formatWarWearinessTooltip(weariness: number, quietCycles: number): string {
  const value = resolveWarWeariness({ warWeariness: weariness })
  const trend = warWearinessTrendLabel(quietCycles)
  const penalty = warWearinessContentmentPenalty(value)
  const penaltyLine =
    penalty < 0
      ? `Populace drift ${penalty} empire-wide while weariness stays high.`
      : 'No contentment drift yet — weariness is still low.'
  return [
    `War weariness ${value}/100 · ${trend}.`,
    penaltyLine,
    'Rises when mandates launch, when assaults fail, when voidships are lost, and when border raids breach.',
    'Falls each quiet mandate cycle; faster after several cycles without assault.',
  ].join(' ')
}

export function warWearinessThresholdEvents(previous: number, next: number): GameEvent[] {
  const events: GameEvent[] = []
  if (previous < WAR_WEARINESS_CONTENTMENT_THRESHOLD && next >= WAR_WEARINESS_CONTENTMENT_THRESHOLD) {
    events.push(
      createEvent(
        'warning',
        'Commons grow weary of the long campaign — mandate fatigue crosses the populace threshold.'
      )
    )
  }
  if (previous < WAR_WEARINESS_HIGH_THRESHOLD && next >= WAR_WEARINESS_HIGH_THRESHOLD) {
    events.push(
      createEvent(
        'danger',
        'Iron Suns grow dim in the public eye — war weariness now weighs heavily on the Throne.'
      )
    )
  }
  if (
    previous >= WAR_WEARINESS_CONTENTMENT_THRESHOLD &&
    next < WAR_WEARINESS_CONTENTMENT_THRESHOLD
  ) {
    events.push(
      createEvent(
        'info',
        'A season of quiet lanes: commons set aside mandate fatigue for now.'
      )
    )
  }
  return events
}