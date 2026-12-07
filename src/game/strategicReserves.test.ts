import { describe, expect, it } from 'vitest'
import {
  DEFAULT_STRATEGIC_RESERVE_FLOORS,
  formatReserveSpendWarnings,
  getReserveSpendWarnings,
  isStockpileBelowReserve,
  normalizeStrategicReserveFloors,
  stockpileAfterSpend,
} from './strategicReserves'
import { makeResources } from './testFixtures'

describe('strategic reserves', () => {
  it('defaults missing floors to zero', () => {
    expect(normalizeStrategicReserveFloors(undefined)).toEqual(DEFAULT_STRATEGIC_RESERVE_FLOORS)
    expect(normalizeStrategicReserveFloors({ minerals: 12.9 })).toEqual({
      ...DEFAULT_STRATEGIC_RESERVE_FLOORS,
      minerals: 12,
    })
  })

  it('detects spend that would dip below a floor', () => {
    const current = makeResources({ alloys: 120 })
    const cost = makeResources({ alloys: 40 })
    const floors = makeResources({ alloys: 100 })
    const warnings = getReserveSpendWarnings(current, cost, floors)
    expect(warnings).toHaveLength(1)
    expect(warnings[0].after).toBe(80)
    expect(formatReserveSpendWarnings(warnings)).toBe(
      'Dips alloys below reserve (120 → 80, floor 100)'
    )
  })

  it('ignores floors set to zero', () => {
    const current = makeResources({ food: 5 })
    const cost = makeResources({ food: 5 })
    expect(getReserveSpendWarnings(current, cost, DEFAULT_STRATEGIC_RESERVE_FLOORS)).toEqual([])
  })

  it('computes stockpile after spend', () => {
    const current = makeResources({ credits: 50, minerals: 10 })
    const cost = makeResources({ credits: 15 })
    expect(stockpileAfterSpend(current, cost)).toEqual(
      makeResources({ credits: 35, minerals: 10 })
    )
  })

  it('flags current stockpile under reserve', () => {
    const floors = makeResources({ energy: 40 })
    expect(isStockpileBelowReserve(39, 'energy', floors)).toBe(true)
    expect(isStockpileBelowReserve(40, 'energy', floors)).toBe(false)
    expect(isStockpileBelowReserve(10, 'energy', DEFAULT_STRATEGIC_RESERVE_FLOORS)).toBe(false)
  })
})