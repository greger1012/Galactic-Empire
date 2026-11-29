import { describe, expect, it } from 'vitest'
import {
  DEFAULT_TITHE_RATE,
  TITHE_CONTENTMENT_DELTA,
  TITHE_CREDIT_MULT,
  formatTitheEffectSummary,
  normalizeTitheRate,
  titheContentmentFactor,
  titheCreditMultiplier,
} from './tithe'

describe('tithe rate helpers', () => {
  it('uses neutral multipliers and no factor for standard default', () => {
    expect(titheCreditMultiplier(DEFAULT_TITHE_RATE)).toBe(1)
    expect(titheContentmentFactor(DEFAULT_TITHE_RATE)).toBeNull()
    expect(TITHE_CREDIT_MULT.standard).toBe(1)
    expect(TITHE_CONTENTMENT_DELTA.standard).toBe(0)
  })

  it('applies lenient, heavy, and crushing credit and contentment values', () => {
    expect(titheCreditMultiplier('lenient')).toBe(0.8)
    expect(titheContentmentFactor('lenient')?.delta).toBe(8)

    expect(titheCreditMultiplier('heavy')).toBe(1.2)
    expect(titheContentmentFactor('heavy')?.delta).toBe(-8)

    expect(titheCreditMultiplier('crushing')).toBe(1.4)
    expect(titheContentmentFactor('crushing')?.delta).toBe(-18)
  })

  it('normalizes unknown save values to standard', () => {
    expect(normalizeTitheRate(undefined)).toBe('standard')
    expect(normalizeTitheRate('invalid')).toBe('standard')
    expect(normalizeTitheRate('heavy')).toBe('heavy')
  })

  it('summarizes effects for the UI', () => {
    expect(formatTitheEffectSummary('standard')).toMatch(/no change/i)
    expect(formatTitheEffectSummary('lenient')).toMatch(/-20%/)
    expect(formatTitheEffectSummary('crushing')).toMatch(/\+40%/)
  })
})