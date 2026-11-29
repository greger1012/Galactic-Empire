import { describe, expect, it } from 'vitest'
import { TECHS, calculateResearchRate, canResearch, getTechModifiers } from './research'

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

describe('canResearch', () => {
  it('allows tier-one inquiries with no prerequisites', () => {
    expect(canResearch(TECHS.deepStrata, [])).toBe(true)
    expect(canResearch(TECHS.lanceCalibration, [])).toBe(true)
  })

  it('blocks inquiries when prerequisites are missing', () => {
    expect(canResearch(TECHS.vitaeGenomics, [])).toBe(false)
    expect(canResearch(TECHS.vitaeGenomics, ['luminFocusing'])).toBe(true)
    expect(canResearch(TECHS.modularForges, ['mercantileCharter'])).toBe(false)
  })

  it('rejects already integrated doctrines', () => {
    expect(canResearch(TECHS.deepStrata, ['deepStrata'])).toBe(false)
  })
})

describe('getTechModifiers', () => {
  it('stacks economy production and construction bonuses', () => {
    const mods = getTechModifiers(['deepStrata', 'luminFocusing', 'mercantileCharter', 'modularForges'])
    expect(mods.mineralMult).toBeCloseTo(1.2)
    expect(mods.energyMult).toBeCloseTo(1.2)
    expect(mods.creditMult).toBeCloseTo(1.3)
    expect(mods.buildingCostMult).toBeCloseTo(0.85)
  })

  it('applies military void and legion bonuses', () => {
    const mods = getTechModifiers(['voidDrydocks', 'lanceCalibration', 'legionPlate', 'pulseRifles'])
    expect(mods.shipCostMult).toBeCloseTo(0.85)
    expect(mods.fleetPowerMult).toBeCloseTo(1.15)
    expect(mods.legionHealthBonus).toBe(25)
    expect(mods.legionDamageMult).toBeCloseTo(1.2)
  })

  it('applies science research and habitation bonuses', () => {
    const mods = getTechModifiers(['noosphericUplink', 'kineticActuators', 'gravWells'])
    expect(mods.researchMult).toBeCloseTo(1.5)
    expect(mods.legionSpeedMult).toBeCloseTo(1.15)
    expect(mods.suppressionMult).toBeCloseTo(0.5)
    expect(mods.populationCapMult).toBeCloseTo(1.25)
  })
})