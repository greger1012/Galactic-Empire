import { describe, expect, it } from 'vitest'
import { formatShipTypeCountLabel, getFleetSummary } from './fleetSummary'
import { getFleetPower } from './engine'
import { getTechModifiers } from './research'
import type { Fleet } from './types'

const EMPTY_FLEET: Fleet = { scout: 0, frigate: 0, destroyer: 0, carrier: 0, battleship: 0 }

describe('getFleetSummary', () => {
  it('reports empty state when there are no ships', () => {
    const mods = getTechModifiers([])
    const summary = getFleetSummary(EMPTY_FLEET, mods)
    expect(summary.isEmpty).toBe(true)
    expect(summary.totalShips).toBe(0)
    expect(summary.totalPower).toBe(0)
    expect(summary.totalPower).toBe(getFleetPower(EMPTY_FLEET, mods))
    expect(summary.totalPowerFormatted).toBe('0')
    expect(summary.shipTypeCounts).toEqual([])
    expect(summary.breakdownText).toBe('')
  })

  it('aggregates a single ship type', () => {
    const fleet: Fleet = { scout: 0, frigate: 3, destroyer: 0, carrier: 0, battleship: 0 }
    const mods = getTechModifiers([])
    const summary = getFleetSummary(fleet, mods)
    expect(summary.isEmpty).toBe(false)
    expect(summary.totalShips).toBe(3)
    expect(summary.totalPower).toBe(45)
    expect(summary.totalPower).toBe(getFleetPower(fleet, mods))
    expect(summary.shipTypeCounts).toHaveLength(1)
    expect(summary.shipTypeCounts[0]).toMatchObject({
      shipType: 'frigate',
      count: 3,
      label: '3 Lance Frigates',
    })
    expect(summary.breakdownText).toBe('3 Lance Frigates')
  })

  it('aggregates multiple ship types and applies fleet power modifiers', () => {
    const fleet: Fleet = { scout: 2, frigate: 1, destroyer: 0, carrier: 1, battleship: 0 }
    const mods = getTechModifiers(['lanceCalibration'])
    const summary = getFleetSummary(fleet, mods)
    expect(summary.totalShips).toBe(4)
    expect(summary.totalPower).toBe(getFleetPower(fleet, mods))
    expect(summary.totalPower).toBe(Math.floor((2 * 5 + 1 * 15 + 1 * 80) * mods.fleetPowerMult))
    expect(summary.shipTypeCounts.map((e) => e.label)).toEqual([
      '2 Spectre Corvettes',
      '1 Lance Frigate',
      '1 Sovereign Carrier',
    ])
    expect(summary.breakdownText).toContain('Spectre Corvettes')
    expect(summary.breakdownText).toContain('Lance Frigate')
  })
})

describe('formatShipTypeCountLabel', () => {
  it('uses singular form for one ship', () => {
    expect(formatShipTypeCountLabel('Lance Frigate', 1)).toBe('1 Lance Frigate')
  })
})