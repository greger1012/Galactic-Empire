import type { ContentmentFactor } from './contentment'

export type TitheRate = 'lenient' | 'standard' | 'heavy' | 'crushing'

export const DEFAULT_TITHE_RATE: TitheRate = 'standard'

export const TITHE_ORDER: TitheRate[] = ['lenient', 'standard', 'heavy', 'crushing']

export const TITHE_CREDIT_MULT: Record<TitheRate, number> = {
  lenient: 0.8,
  standard: 1,
  heavy: 1.2,
  crushing: 1.4,
}

export const TITHE_CONTENTMENT_DELTA: Record<TitheRate, number> = {
  lenient: 8,
  standard: 0,
  heavy: -8,
  crushing: -18,
}

export const TITHE_LABELS: Record<TitheRate, string> = {
  lenient: 'Lenient',
  standard: 'Standard',
  heavy: 'Heavy',
  crushing: 'Crushing',
}

const TITHE_FACTOR_LABELS: Record<TitheRate, string> = {
  lenient: 'Lenient tithe relief',
  standard: 'Standard tithe',
  heavy: 'Heavy imperial tithe',
  crushing: 'Crushing tithe levy',
}

export function isTitheRate(value: unknown): value is TitheRate {
  return typeof value === 'string' && value in TITHE_CREDIT_MULT
}

export function normalizeTitheRate(value: unknown): TitheRate {
  return isTitheRate(value) ? value : DEFAULT_TITHE_RATE
}

export function titheCreditMultiplier(rate: TitheRate): number {
  return TITHE_CREDIT_MULT[rate]
}

export function titheContentmentFactor(rate: TitheRate): ContentmentFactor | null {
  const delta = TITHE_CONTENTMENT_DELTA[rate]
  if (delta === 0) return null
  return { id: 'tithe', label: TITHE_FACTOR_LABELS[rate], delta }
}

export function formatTitheCreditEffect(rate: TitheRate): string {
  const pct = Math.round((TITHE_CREDIT_MULT[rate] - 1) * 100)
  if (pct === 0) return 'Credits: no change'
  return `Credits: ${pct > 0 ? '+' : ''}${pct}%`
}

export function formatTitheContentmentEffect(rate: TitheRate): string {
  const delta = TITHE_CONTENTMENT_DELTA[rate]
  if (delta === 0) return 'Contentment: neutral'
  return `Contentment: ${delta >= 0 ? '+' : ''}${delta}`
}

export function formatTitheEffectSummary(rate: TitheRate): string {
  return `${formatTitheCreditEffect(rate)} · ${formatTitheContentmentEffect(rate)}`
}