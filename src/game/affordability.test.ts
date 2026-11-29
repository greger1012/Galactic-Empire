import { describe, expect, it } from 'vitest'
import {
  formatShortfallHint,
  getResourceShortfalls,
  isAffordable,
} from './affordability'
import type { Resources } from './types'

const stock: Resources = {
  minerals: 100,
  energy: 50,
  food: 30,
  credits: 10,
}

describe('getResourceShortfalls', () => {
  it('returns empty when affordable', () => {
    expect(getResourceShortfalls(stock, { minerals: 40, energy: 20, food: 0, credits: 5 })).toEqual(
      []
    )
    expect(isAffordable(stock, { minerals: 40, energy: 20, food: 0, credits: 5 })).toBe(true)
  })

  it('reports exact missing amount for one resource', () => {
    const shortfalls = getResourceShortfalls(stock, {
      minerals: 150,
      energy: 0,
      food: 0,
      credits: 0,
    })
    expect(shortfalls).toEqual([{ resource: 'minerals', missing: 50 }])
    expect(formatShortfallHint(shortfalls)).toBe('Need 50 more Adamant')
  })

  it('lists every resource that is short', () => {
    const cost: Resources = { minerals: 200, energy: 80, food: 0, credits: 25 }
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
    })
    expect(shortfalls).toEqual([{ resource: 'minerals', missing: 40 }])
    expect(formatShortfallHint(shortfalls)).toBe('Need 40 more Adamant')
    expect(Math.floor(fractional.minerals)).toBe(960)
    expect(1000 - Math.floor(fractional.minerals)).toBe(40)
  })

  it('ignores zero or absent need on cost keys', () => {
    expect(
      getResourceShortfalls(stock, { minerals: 0, energy: 0, food: 0, credits: 0 })
    ).toEqual([])
    expect(
      getResourceShortfalls(stock, { minerals: 50, energy: 0, food: 0, credits: 0 })
    ).toEqual([])
  })
})