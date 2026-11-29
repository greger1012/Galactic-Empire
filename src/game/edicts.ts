import type { ContentmentFactor } from './contentment'
import type { Planet, ProductionRates } from './types'

export type ImperialEdict =
  | 'none'
  | 'war-economy'
  | 'bread-and-circuses'
  | 'martial-law'
  | 'free-markets'

export const DEFAULT_IMPERIAL_EDICT: ImperialEdict = 'none'

export const EDICT_ORDER: ImperialEdict[] = [
  'none',
  'war-economy',
  'bread-and-circuses',
  'martial-law',
  'free-markets',
]

export const EDICT_LABELS: Record<ImperialEdict, string> = {
  none: 'None',
  'war-economy': 'War Economy',
  'bread-and-circuses': 'Bread and Circuses',
  'martial-law': 'Martial Law',
  'free-markets': 'Free Markets',
}

export const EDICT_CHANGE_CREDIT_COST = 80
export const EDICT_CHANGE_COOLDOWN_CYCLES = 5
export const BREAD_AND_CIRCUSES_CYCLE_COST = 15

export const MARTIAL_LAW_CONTENTMENT_FLOOR = 25

const EDICT_EMPIRE_MULT: Record<ImperialEdict, ProductionRates> = {
  none: { minerals: 1, energy: 1, food: 1, credits: 1, alloys: 1 },
  'war-economy': { minerals: 1.1, energy: 1.1, food: 1, credits: 0.95, alloys: 1.1 },
  'bread-and-circuses': { minerals: 1, energy: 1, food: 1, credits: 1, alloys: 1 },
  'martial-law': { minerals: 0.95, energy: 0.95, food: 0.95, credits: 0.95, alloys: 1 },
  'free-markets': { minerals: 1, energy: 1, food: 0.95, credits: 1.1, alloys: 1 },
}

const EDICT_CONTENTMENT_DELTA: Partial<Record<ImperialEdict, number>> = {
  'war-economy': -5,
  'bread-and-circuses': 6,
  'martial-law': -3,
}

const EDICT_FACTOR_LABELS: Partial<Record<ImperialEdict, string>> = {
  'war-economy': 'War Economy',
  'bread-and-circuses': 'Bread and Circuses',
  'martial-law': 'Martial Law',
}

export function isImperialEdict(value: unknown): value is ImperialEdict {
  return typeof value === 'string' && value in EDICT_EMPIRE_MULT
}

export function normalizeImperialEdict(value: unknown): ImperialEdict {
  return isImperialEdict(value) ? value : DEFAULT_IMPERIAL_EDICT
}

export function normalizeEdictCooldown(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return 0
  return Math.floor(value)
}

export function edictEmpireResourceMult(edict: ImperialEdict, resource: keyof ProductionRates): number {
  return EDICT_EMPIRE_MULT[edict][resource]
}

export function edictEmpireResourceMults(edict: ImperialEdict): ProductionRates {
  return { ...EDICT_EMPIRE_MULT[edict] }
}

export function edictContentmentFactor(
  edict: ImperialEdict,
  breadAndCircusesActive = true
): ContentmentFactor | null {
  if (edict === 'bread-and-circuses' && !breadAndCircusesActive) return null
  const delta = EDICT_CONTENTMENT_DELTA[edict]
  if (delta == null || delta === 0) return null
  const label = EDICT_FACTOR_LABELS[edict]
  if (!label) return null
  return { id: `edict-${edict}`, label, delta }
}

export function applyEdictContentmentFloor(
  target: number,
  edict: ImperialEdict,
  owner: Planet['owner']
): number {
  if (owner !== 'player' || edict !== 'martial-law') return target
  return Math.max(MARTIAL_LAW_CONTENTMENT_FLOOR, target)
}

export function enactEdictCreditCost(
  from: ImperialEdict,
  to: ImperialEdict,
  cooldownRemaining: number
): number | null {
  if (to === from) return null
  if (cooldownRemaining > 0) return null
  if (to === 'none') return 0
  return EDICT_CHANGE_CREDIT_COST
}

export function canAffordEdictChange(
  from: ImperialEdict,
  to: ImperialEdict,
  cooldownRemaining: number,
  credits: number
): boolean {
  const cost = enactEdictCreditCost(from, to, cooldownRemaining)
  if (cost === null) return false
  return credits >= cost
}

export function breadAndCircusesAffordable(creditsAfterProduction: number): boolean {
  return creditsAfterProduction >= BREAD_AND_CIRCUSES_CYCLE_COST
}

export function breadAndCircusesSkippedMessage(): string {
  return `Bread and Circuses levy skipped — treasury lacks ${BREAD_AND_CIRCUSES_CYCLE_COST} sovereign-marks this cycle.`
}

export function edictEnactedMessage(label: string, cost: number): string {
  if (cost > 0) {
    return `Imperial edict enacted: ${label} (−${cost} sovereign-marks). Mandate settles in ${EDICT_CHANGE_COOLDOWN_CYCLES} cycles.`
  }
  return `Imperial edict rescinded: ${label}. Mandate settles in ${EDICT_CHANGE_COOLDOWN_CYCLES} cycles.`
}

export function edictChangeBlockedMessage(cooldownRemaining: number): string {
  return `Imperial edict cannot be altered for ${cooldownRemaining} more mandate cycle${
    cooldownRemaining === 1 ? '' : 's'
  }.`
}

function formatPct(mult: number): string {
  const pct = Math.round((mult - 1) * 100)
  if (pct === 0) return 'no change'
  return `${pct > 0 ? '+' : ''}${pct}%`
}

export function formatEdictEffectSummary(edict: ImperialEdict): string {
  if (edict === 'none') return 'No imperial policy — yields unchanged.'
  const mult = EDICT_EMPIRE_MULT[edict]
  const parts: string[] = []
  if (mult.minerals !== 1) parts.push(`Minerals ${formatPct(mult.minerals)}`)
  if (mult.energy !== 1) parts.push(`Energy ${formatPct(mult.energy)}`)
  if (mult.food !== 1) parts.push(`Food ${formatPct(mult.food)}`)
  if (mult.credits !== 1) parts.push(`Credits ${formatPct(mult.credits)}`)
  if (mult.alloys !== 1) parts.push(`Alloys ${formatPct(mult.alloys)}`)
  if (edict === 'bread-and-circuses') {
    parts.push(`${BREAD_AND_CIRCUSES_CYCLE_COST} cr/cycle`)
  }
  if (edict === 'martial-law') {
    parts.push(`Contentment floor ${MARTIAL_LAW_CONTENTMENT_FLOOR}`)
  }
  const contentment = EDICT_CONTENTMENT_DELTA[edict]
  if (contentment != null) {
    parts.push(`Contentment ${contentment >= 0 ? '+' : ''}${contentment}`)
  }
  return parts.join(' · ')
}
