import { describe, expect, it } from 'vitest'
import {
  calculateResourceCycleDeltas,
  formatResourceDelta,
  formatResourceDeltaTooltip,
} from './engine'
import { getTechModifiers } from './research'
import { playerPlanetWithBuildings } from './testFixtures'

describe('calculateResourceCycleDeltas', () => {
  it('returns net as production minus consumption', () => {
    const planet = playerPlanetWithBuildings([
      { type: 'extractionHub', level: 2 },
      { type: 'solarArray', level: 1 },
    ])
    const { production, consumption, net } = calculateResourceCycleDeltas(
      [planet],
      getTechModifiers([])
    )
    expect(net.minerals).toBe(production.minerals - consumption.minerals)
    expect(net.energy).toBe(production.energy - consumption.energy)
    expect(net.food).toBe(production.food - consumption.food)
    expect(net.credits).toBe(production.credits - consumption.credits)
  })

  it('matches advanceTick net math for population food demand', () => {
    const planet = playerPlanetWithBuildings([{ type: 'hydroponics', level: 1 }])
    const { production, consumption, net } = calculateResourceCycleDeltas(
      [planet],
      getTechModifiers([])
    )
    expect(production.food).toBeCloseTo(3.6)
    expect(consumption.food).toBeGreaterThan(0)
    expect(net.food).toBeCloseTo(production.food - consumption.food)
  })
})

describe('formatResourceDelta', () => {
  it('formats signed floored values for the HUD', () => {
    expect(formatResourceDelta(12.4)).toBe('+12')
    expect(formatResourceDelta(-3.2)).toBe('-4')
    expect(formatResourceDelta(0)).toBe('0')
    expect(formatResourceDelta(-0.4)).toBe('-1')
    expect(formatResourceDelta(12_500)).toBe('+12.5k')
  })
})

describe('formatResourceDeltaTooltip', () => {
  it('summarizes production and upkeep', () => {
    expect(formatResourceDeltaTooltip(6, 2)).toBe('Production: +6 · Upkeep: 2')
    expect(formatResourceDeltaTooltip(0, 0)).toBe('Production: 0 · Upkeep: 0')
    expect(formatResourceDeltaTooltip(3.6, 1.5)).toBe('Production: +3.6 · Upkeep: 1.5')
  })
})