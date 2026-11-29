import { describe, expect, it } from 'vitest'
import {
  formatResearchCyclesEta,
  getCyclesUntilResearchComplete,
  getResearchProgressPercent,
} from './researchProgress'

describe('getResearchProgressPercent', () => {
  it('is zero at start', () => {
    expect(getResearchProgressPercent(0, 100)).toBe(0)
  })

  it('reflects midpoint progress', () => {
    expect(getResearchProgressPercent(50, 100)).toBe(50)
  })

  it('caps at 100 near complete', () => {
    expect(getResearchProgressPercent(99, 100)).toBe(99)
    expect(getResearchProgressPercent(150, 100)).toBe(100)
  })
})

describe('getCyclesUntilResearchComplete', () => {
  it('ceil-remaining from start', () => {
    expect(getCyclesUntilResearchComplete(0, 100, 2.5)).toBe(40)
  })

  it('accounts for partial progress mid-research', () => {
    expect(getCyclesUntilResearchComplete(7, 20, 2)).toBe(7)
  })

  it('returns one cycle when a sliver remains', () => {
    expect(getCyclesUntilResearchComplete(99, 100, 10)).toBe(1)
  })

  it('returns null when rate is zero', () => {
    expect(getCyclesUntilResearchComplete(0, 100, 0)).toBeNull()
    expect(getCyclesUntilResearchComplete(50, 100, -1)).toBeNull()
  })
})

describe('formatResearchCyclesEta', () => {
  it('pluralizes cycles', () => {
    expect(formatResearchCyclesEta(5)).toBe('~5 cycles left')
    expect(formatResearchCyclesEta(1)).toBe('~1 cycle left')
  })

  it('returns null when cycles is null', () => {
    expect(formatResearchCyclesEta(null)).toBeNull()
  })
})