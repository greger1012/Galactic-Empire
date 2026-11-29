import { describe, expect, it } from 'vitest'
import { calculateResearchRate, getTechModifiers } from './research'

describe('calculateResearchRate', () => {
  it('returns baseline insight with no throne nodes', () => {
    expect(calculateResearchRate(0, getTechModifiers([]))).toBe(0.5)
  })

  it('adds 0.6 insight per throne node tier', () => {
    expect(calculateResearchRate(4, getTechModifiers([]))).toBeCloseTo(0.5 + 4 * 0.6)
  })

  it('applies noospheric uplink research multiplier', () => {
    const mods = getTechModifiers(['noosphericUplink'])
    expect(calculateResearchRate(2, mods)).toBeCloseTo((0.5 + 2 * 0.6) * 1.5)
  })
})