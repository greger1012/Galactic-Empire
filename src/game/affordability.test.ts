import { describe, expect, it } from 'vitest'
import {
  formatAffordabilityHint,
  formatShortfallHint,
  getCyclesUntilAffordable,
  getResourceShortfalls,
  isAffordable,
} from './affordability'
import { makeResources } from './testFixtures'
import type { Resources } from './types'

const stock: Resources = makeResources({
  minerals: 100,
  energy: 50,
  food: 30,
  credits: 10,
})

describe('getResourceShortfalls', () => {
  it('returns empty when affordable', () => {
    expect(
      getResourceShortfalls(stock, { minerals: 40, energy: 20, food: 0, credits: 5, alloys: 0 })
    ).toEqual([])
    expect(isAffordable(stock, { minerals: 40, energy: 20, food: 0, credits: 5, alloys: 0 })).toBe(true)
  })

  it('reports exact missing amount for one resource', () => {
    const shortfalls = getResourceShortfalls(stock, {
      minerals: 150,
      energy: 0,
      food: 0,
      credits: 0,
      alloys: 0,
    })
    expect(shortfalls).toEqual([{ resource: 'minerals', missing: 50 }])
    expect(formatShortfallHint(shortfalls)).toBe('Need 50 more Adamant')
  })

  it('lists every resource that is short', () => {
    const cost: Resources = { minerals: 200, energy: 80, food: 0, credits: 25, alloys: 0 }
    const shortfalls = getResourceShortfalls(stock, cost)
    expect(shortfalls).toEqual([
      { resource: 'minerals', missing: 100 },
      { resource: 'energy', missing: 30 },
      { resource: 'credits', missing: 15 },
    ])
    expect(formatShortfallHint(shortfalls)).toBe(
      'Need 100 more Adamant, Need 30 more Lumin, Need 15 more Sovereign Marks'
    )
  })

  it('rounds missing up for fractional stockpiles (resource bar floors display)', () => {
    const fractional: Resources = {
      ...stock,
      minerals: 960.4,
    }
    const shortfalls = getResourceShortfalls(fractional, {
      minerals: 1000,
      energy: 0,
      food: 0,
      credits: 0,
      alloys: 0,
    })
    expect(shortfalls).toEqual([{ resource: 'minerals', missing: 40 }])
    expect(formatShortfallHint(shortfalls)).toBe('Need 40 more Adamant')
    expect(Math.floor(fractional.minerals)).toBe(960)
    expect(1000 - Math.floor(fractional.minerals)).toBe(40)
  })

  it('ignores zero or absent need on cost keys', () => {
    expect(
      getResourceShortfalls(stock, { minerals: 0, energy: 0, food: 0, credits: 0, alloys: 0 })
    ).toEqual([])
    expect(
      getResourceShortfalls(stock, { minerals: 50, energy: 0, food: 0, credits: 0, alloys: 0 })
    ).toEqual([])
  })
})

const flatRates = { minerals: 10, energy: 5, food: 3, credits: 2, alloys: 0 }

describe('getCyclesUntilAffordable', () => {
  it('returns 0 when already affordable', () => {
    expect(
      getCyclesUntilAffordable(stock, { minerals: 40, energy: 20, food: 0, credits: 5, alloys: 0 }, flatRates)
    ).toBe(0)
  })

  it('ceil-divides a single short resource', () => {
    expect(
      getCyclesUntilAffordable(stock, { minerals: 150, energy: 0, food: 0, credits: 0, alloys: 0 }, flatRates)
    ).toBe(5)
    expect(
      getCyclesUntilAffordable(stock, { minerals: 151, energy: 0, food: 0, credits: 0, alloys: 0 }, flatRates)
    ).toBe(6)
  })

  it('uses the max across multiple short resources', () => {
    const cost: Resources = { minerals: 200, energy: 80, food: 0, credits: 25, alloys: 0 }
    expect(getCyclesUntilAffordable(stock, cost, flatRates)).toBe(10)
  })

  it('returns null when any short resource has non-positive rate', () => {
    expect(
      getCyclesUntilAffordable(
        stock,
        { minerals: 150, energy: 0, food: 0, credits: 0, alloys: 0 },
        { ...flatRates, minerals: 0 }
      )
    ).toBeNull()
    expect(
      getCyclesUntilAffordable(
        stock,
        { minerals: 150, energy: 0, food: 0, credits: 0, alloys: 0 },
        { ...flatRates, minerals: -1 }
      )
    ).toBeNull()
  })

  it('handles fractional production rates', () => {
    expect(
      getCyclesUntilAffordable(
        stock,
        { minerals: 140, energy: 0, food: 0, credits: 0, alloys: 0 },
        { ...flatRates, minerals: 13.5 }
      )
    ).toBe(3)
  })
})

describe('formatAffordabilityHint', () => {
  it('appends cycle ETA when rates are provided', () => {
    expect(
      formatAffordabilityHint(
        stock,
        { minerals: 150, energy: 0, food: 0, credits: 0, alloys: 0 },
        flatRates
      )
    ).toBe('Need 50 more Adamant (~5 cycles)')
  })

  it('appends not increasing when production cannot cover shortfall', () => {
    expect(
      formatAffordabilityHint(
        stock,
        { minerals: 150, energy: 0, food: 0, credits: 0, alloys: 0 },
        { ...flatRates, minerals: 0 }
      )
    ).toBe('Need 50 more Adamant (not increasing)')
  })

  it('matches legacy shortfall text without rates', () => {
    const shortfalls = getResourceShortfalls(stock, {
      minerals: 150,
      energy: 0,
      food: 0,
      credits: 0,
      alloys: 0,
    })
    expect(formatAffordabilityHint(stock, { minerals: 150, energy: 0, food: 0, credits: 0, alloys: 0 })).toBe(
      formatShortfallHint(shortfalls)
    )
  })
})
