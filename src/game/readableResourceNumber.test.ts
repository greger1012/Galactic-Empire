import { describe, expect, it } from 'vitest'
import {
  formatReadableResourceDelta,
  formatReadableResourceNumber,
} from './readableResourceNumber'

describe('formatReadableResourceNumber', () => {
  it('formats plain grouped values below 10k', () => {
    expect(formatReadableResourceNumber(0)).toBe('0')
    expect(formatReadableResourceNumber(999)).toBe('999')
    expect(formatReadableResourceNumber(1234)).toBe('1,234')
    expect(formatReadableResourceNumber(9999)).toBe('9,999')
  })

  it('formats compact values at and above 10k', () => {
    expect(formatReadableResourceNumber(10000)).toBe('10k')
    expect(formatReadableResourceNumber(12345)).toBe('12.3k')
    expect(formatReadableResourceNumber(999999)).toBe('999.9k')
    expect(formatReadableResourceNumber(1_000_000)).toBe('1M')
    expect(formatReadableResourceNumber(4_567_890)).toBe('4.5M')
    expect(formatReadableResourceNumber(1.2e9)).toBe('1.2B')
  })

  it('floors fractional inputs', () => {
    expect(formatReadableResourceNumber(1234.9)).toBe('1,234')
    expect(formatReadableResourceNumber(9999.99)).toBe('9,999')
    expect(formatReadableResourceNumber(12_399.9)).toBe('12.3k')
    expect(formatReadableResourceNumber(1_000_000.99)).toBe('1M')
  })

  it('handles negatives', () => {
    expect(formatReadableResourceNumber(-1234)).toBe('-1,234')
    expect(formatReadableResourceNumber(-12_345)).toBe('-12.3k')
    expect(formatReadableResourceNumber(-0.4)).toBe('-1')
  })
})

describe('formatReadableResourceDelta', () => {
  it('rounds like the legacy HUD and applies readable formatting', () => {
    expect(formatReadableResourceDelta(0)).toBe('0')
    expect(formatReadableResourceDelta(12.4)).toBe('+12')
    expect(formatReadableResourceDelta(-3.2)).toBe('-3')
    expect(formatReadableResourceDelta(-0.4)).toBe('0')
    expect(formatReadableResourceDelta(12_500)).toBe('+12.5k')
    expect(formatReadableResourceDelta(-1_000_000)).toBe('-1M')
  })
})