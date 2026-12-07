import {
  CONTENTMENT_DRIFT_PER_TICK,
  CONTENTMENT_LOW_THRESHOLD,
  CONTENTMENT_RIOTS_PENALTY_MULT,
  CONTENTMENT_RIOTS_THRESHOLD,
  CONTENTMENT_UNREST_PENALTY_MULT,
  DEFAULT_CONTENTMENT,
  clampContentment,
  driftContentmentToward,
  getContentmentFactors,
  getContentmentTarget,
  resolvePlanetContentment,
  tickPlanetContentment,
  type ContentmentFactor,
  type ContentmentTickContext,
} from './contentment'
import { DEFAULT_IMPERIAL_EDICT, MARTIAL_LAW_CONTENTMENT_FLOOR, applyEdictContentmentFloor, type ImperialEdict } from './edicts'
import {
  INSURRECTION_RIOTS_GAIN,
  INSURRECTION_UNREST_GAIN,
} from './insurrection'
import type { Planet } from './types'

export type ContentmentBreakdownTrend = 'rising' | 'falling' | 'steady'

export type PlanetContentmentBreakdownLineKind =
  | 'baseline'
  | 'pressure'
  | 'adjustment'
  | 'subtotal'
  | 'cycle'

export interface PlanetContentmentBreakdownFactor {
  id: string
  kind: PlanetContentmentBreakdownLineKind
  label: string
  contribution: number
  reason: string
}

export interface PlanetContentmentBreakdown {
  planetId: string
  current: number
  target: number
  trend: ContentmentBreakdownTrend
  targetFactors: PlanetContentmentBreakdownFactor[]
  cycleChange: number
  cycleFactors: PlanetContentmentBreakdownFactor[]
  thresholdNote: string | null
}

export interface BuildPlanetContentmentBreakdownParams {
  planet: Planet
  ctx: ContentmentTickContext
}

const FACTOR_REASONS: Record<string, string> = {
  food: 'Imperial food ledger runs short this cycle.',
  'food-surplus': 'Provender surpluses lift spirits empire-wide.',
  credits: 'Levy collections trail projected outlays.',
  'credits-surplus': 'Sovereign-mark trade runs ahead of obligations.',
  crowding: 'Population presses local habitation limits.',
  room: 'Open land and elbow room ease pressures.',
  occupation: 'Fresh conquest still awaits full pacification.',
  contested: 'Enemy fleets contest this star system.',
  war: 'The wider mandate remains at arms.',
  tithe: 'Imperial tithe burden colours local patience.',
  designation: 'Industrial designation shapes daily life here.',
  'great-work': 'A great work reshapes the skyline.',
  'edict-none': 'No imperial edict redirects civic attention.',
  'edict-war-economy': 'War economy edict strains civilian comforts.',
  'edict-bread-and-circuses': 'Bread and circuses edict buys goodwill.',
  'edict-martial-law': 'Martial law edict enforces grim order.',
  'edict-free-markets': 'Free markets edict loosens imperial grip.',
  'treasury-default': 'Recent treasury default sours public trust.',
  'war-weariness': 'Campaign fatigue echoes through the populace.',
}

function reasonForFactor(factor: ContentmentFactor): string {
  return FACTOR_REASONS[factor.id] ?? factor.label
}

/** Formats a signed contentment point delta for breakdown rows. */
export function formatContentmentBreakdownAmount(value: number): string {
  if (!Number.isFinite(value) || Math.abs(value) < 1e-9) {
    return '—'
  }
  const rounded = Math.round(value * 10) / 10
  if (Math.abs(rounded) < 1e-9) {
    return '—'
  }
  if (Number.isInteger(rounded)) {
    return rounded > 0 ? `+${rounded}` : `${rounded}`
  }
  const text = rounded.toFixed(1)
  return rounded > 0 ? `+${text}` : text
}

function factorContributionTotal(factors: PlanetContentmentBreakdownFactor[]): number {
  return factors.reduce((sum, line) => sum + line.contribution, 0)
}

function trendFromChange(change: number): ContentmentBreakdownTrend {
  if (change > 0) return 'rising'
  if (change < 0) return 'falling'
  return 'steady'
}

const NEAR_THRESHOLD_MARGIN = 5

export function getContentmentThresholdNote(contentment: number): string | null {
  if (contentment < CONTENTMENT_RIOTS_THRESHOLD) {
    return `Riots — output ${Math.round(CONTENTMENT_RIOTS_PENALTY_MULT * 100)}% and insurrection +${INSURRECTION_RIOTS_GAIN}/cycle while unrest persists.`
  }
  if (contentment < CONTENTMENT_RIOTS_THRESHOLD + NEAR_THRESHOLD_MARGIN) {
    return `Below ${CONTENTMENT_RIOTS_THRESHOLD} the populace riots — output ${Math.round(CONTENTMENT_RIOTS_PENALTY_MULT * 100)}% and insurrection +${INSURRECTION_RIOTS_GAIN}/cycle.`
  }
  if (contentment < CONTENTMENT_LOW_THRESHOLD) {
    return `Unrest — output ${Math.round(CONTENTMENT_UNREST_PENALTY_MULT * 100)}% and insurrection +${INSURRECTION_UNREST_GAIN}/cycle.`
  }
  if (contentment < CONTENTMENT_LOW_THRESHOLD + NEAR_THRESHOLD_MARGIN) {
    return `Below ${CONTENTMENT_LOW_THRESHOLD} unrest grips the world — output ${Math.round(CONTENTMENT_UNREST_PENALTY_MULT * 100)}% and insurrection +${INSURRECTION_UNREST_GAIN}/cycle.`
  }
  return null
}

export function buildPlanetContentmentBreakdown({
  planet,
  ctx,
}: BuildPlanetContentmentBreakdownParams): PlanetContentmentBreakdown | null {
  if (planet.owner !== 'player') return null

  const imperialEdict = ctx.imperialEdict ?? DEFAULT_IMPERIAL_EDICT
  const rawFactors = getContentmentFactors(planet, ctx)
  const targetFactors: PlanetContentmentBreakdownFactor[] = [
    {
      id: 'baseline',
      kind: 'baseline',
      label: 'Baseline morale',
      contribution: DEFAULT_CONTENTMENT,
      reason: 'Default contentment the populace drifts toward without pressures.',
    },
  ]

  for (const factor of rawFactors) {
    targetFactors.push({
      id: factor.id,
      kind: 'pressure',
      label: factor.label,
      contribution: factor.delta,
      reason: reasonForFactor(factor),
    })
  }

  const rawTarget =
    DEFAULT_CONTENTMENT + rawFactors.reduce((sum, factor) => sum + factor.delta, 0)
  const clamped = clampContentment(rawTarget)
  const clampAdjustment = clamped - rawTarget
  if (clampAdjustment !== 0) {
    targetFactors.push({
      id: 'clamp',
      kind: 'adjustment',
      label: 'Contentment cap',
      contribution: clampAdjustment,
      reason:
        clampAdjustment < 0
          ? 'Target would exceed the 100-point contentment ceiling.'
          : 'Target would fall below the 0-point floor.',
    })
  }

  const afterClamp = clamped
  const target = applyEdictContentmentFloor(afterClamp, imperialEdict, planet.owner)
  const floorAdjustment = target - afterClamp
  if (floorAdjustment !== 0) {
    targetFactors.push({
      id: 'martial-law-floor',
      kind: 'adjustment',
      label: 'Martial law floor',
      contribution: floorAdjustment,
      reason: `Imperial edict holds contentment at least ${MARTIAL_LAW_CONTENTMENT_FLOOR} on player worlds.`,
    })
  }

  targetFactors.push({
    id: 'target-total',
    kind: 'subtotal',
    label: 'Drift target',
    contribution: target,
    reason: 'Equilibrium contentment this world trends toward each cycle.',
  })

  const current = resolvePlanetContentment(planet)
  const next = driftContentmentToward(current, target)
  const cycleChange = next - current
  const cycleFactors: PlanetContentmentBreakdownFactor[] = []
  if (cycleChange !== 0) {
    cycleFactors.push({
      id: 'drift',
      kind: 'cycle',
      label: 'Drift toward target',
      contribution: cycleChange,
      reason: `Moves ${CONTENTMENT_DRIFT_PER_TICK} point per cycle until the target is reached.`,
    })
  }

  cycleFactors.push({
    id: 'cycle-total',
    kind: 'subtotal',
    label: 'Change this cycle',
    contribution: cycleChange,
    reason: 'Net contentment shift applied on the next mandate tick.',
  })

  return {
    planetId: planet.id,
    current,
    target,
    trend: trendFromChange(cycleChange),
    targetFactors,
    cycleChange,
    cycleFactors,
    thresholdNote: getContentmentThresholdNote(current),
  }
}

/** Sum of non-subtotal target lines should match drift target (subtotal row excluded). */
export function breakdownTargetMatchesSimulation(
  breakdown: PlanetContentmentBreakdown,
  planet: Planet,
  ctx: ContentmentTickContext,
  tolerance = 1e-9
): boolean {
  const lines = breakdown.targetFactors.filter((line) => line.kind !== 'subtotal')
  const sum = factorContributionTotal(lines)
  const expected = getContentmentTarget(planet, ctx)
  return Math.abs(sum - expected) <= tolerance && breakdown.target === expected
}

/** Cycle factors (excluding subtotal) should match tickPlanetContentment delta. */
export function breakdownCycleMatchesSimulation(
  breakdown: PlanetContentmentBreakdown,
  planet: Planet,
  ctx: ContentmentTickContext,
  tolerance = 1e-9
): boolean {
  const patch = tickPlanetContentment(planet, ctx)
  const expectedChange =
    patch.contentment != null ? patch.contentment - resolvePlanetContentment(planet) : 0
  const driftLines = breakdown.cycleFactors.filter((line) => line.kind !== 'subtotal')
  const sum = factorContributionTotal(driftLines)
  return (
    Math.abs(sum - expectedChange) <= tolerance &&
    Math.abs(breakdown.cycleChange - expectedChange) <= tolerance
  )
}

export function resolveImperialEdictForBreakdown(edict: ImperialEdict | undefined): ImperialEdict {
  return edict ?? DEFAULT_IMPERIAL_EDICT
}