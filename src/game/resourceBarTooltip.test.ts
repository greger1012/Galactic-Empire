import { describe, expect, it } from 'vitest'
import {
  formatResourceAmountOneDecimal,
  formatResourceBarTooltipText,
  formatResourceNetPerCycleLabel,
  getResourceStorageCap,
} from './resourceBarTooltip'

describe('formatResourceAmountOneDecimal', () => {
  it('shows integers without a fractional part', () => {
    expect(formatResourceAmountOneDecimal(120)).toBe('120')
    expect(formatResourceAmountOneDecimal(120.04)).toBe('120')
  })

  it('shows up to one decimal place', () => {
    expect(formatResourceAmountOneDecimal(120.04)).toBe('120')
    expect(formatResourceAmountOneDecimal(120.06)).toBe('120.1')
    expect(formatResourceAmountOneDecimal(99.95)).toBe('100')
  })
})

describe('formatResourceNetPerCycleLabel', () => {
  it('formats signed net change per cycle', () => {
    expect(formatResourceNetPerCycleLabel(12.4)).toBe('+12.4 per cycle')
    expect(formatResourceNetPerCycleLabel(-3.2)).toBe('-3.2 per cycle')
    expect(formatResourceNetPerCycleLabel(0)).toBe('0 per cycle')
    expect(formatResourceNetPerCycleLabel(-0.04)).toBe('0 per cycle')
  })
})

describe('formatResourceBarTooltipText', () => {
  it('includes name, stockpile, net, and production breakdown', () => {
    const text = formatResourceBarTooltipText({
      fullName: 'Adamant',
      amount: 742.86,
      netPerCycle: 4.2,
      production: 6,
      consumption: 1.8,
    })
    expect(text).toContain('Adamant')
    expect(text).toContain('742.9')
    expect(text).toContain('+4.2 per cycle')
    expect(text).toContain('Production: +6 · Upkeep: 1.8')
  })

  it('appends cap when provided', () => {
    const text = formatResourceBarTooltipText({
      fullName: 'Lumin',
      amount: 50,
      netPerCycle: 0,
      production: 0,
      consumption: 0,
      storageCap: 999,
    })
    expect(text).toContain('Cap: 999')
  })
})

describe('getResourceStorageCap', () => {
  it('returns undefined when no cap is defined', () => {
    expect(getResourceStorageCap('minerals')).toBeUndefined()
  })
})