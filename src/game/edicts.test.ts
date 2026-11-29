import { describe, expect, it } from 'vitest'
import {
  BREAD_AND_CIRCUSES_CYCLE_COST,
  DEFAULT_IMPERIAL_EDICT,
  EDICT_CHANGE_COOLDOWN_CYCLES,
  EDICT_CHANGE_CREDIT_COST,
  MARTIAL_LAW_CONTENTMENT_FLOOR,
  breadAndCircusesAffordable,
  canAffordEdictChange,
  edictContentmentFactor,
  edictEmpireResourceMults,
  enactEdictCreditCost,
  formatEdictEffectSummary,
  normalizeEdictCooldown,
  normalizeImperialEdict,
  applyEdictContentmentFloor,
} from './edicts'
import { calculateProduction, calculateResourceCycleDeltas } from './engine'
import {
  buildEconomyLedger,
  LEDGER_RESOURCES,
} from './economyLedger'
import {
  DEFAULT_CONTENTMENT,
  getContentmentTarget,
} from './contentment'
import { getTechModifiers } from './research'
import { playerPlanetWithBuildings } from './testFixtures'
import { mergePersistedSave } from './saveFile'
import { createInitialState } from './initialState'

const NO_MODS = getTechModifiers([])
const HOME = () =>
  playerPlanetWithBuildings(
    [
      { type: 'extractionHub', level: 1 },
      { type: 'solarArray', level: 1 },
      { type: 'hydroponics', level: 1 },
    ],
    { id: 'home' }
  )

describe('imperial edict production multipliers', () => {
  it('leaves yields unchanged under None', () => {
    const planet = HOME()
    const baseline = calculateProduction([planet], NO_MODS, 'standard', DEFAULT_IMPERIAL_EDICT)
    const none = calculateProduction([planet], NO_MODS, 'standard', 'none')
    expect(none).toEqual(baseline)
    expect(edictEmpireResourceMults('none')).toEqual({
      minerals: 1,
      energy: 1,
      food: 1,
      credits: 1,
      alloys: 1,
    })
  })

  it('scales war economy minerals, energy, and credits', () => {
    const planet = HOME()
    const baseline = calculateProduction([planet], NO_MODS)
    const war = calculateProduction([planet], NO_MODS, 'standard', 'war-economy')
    expect(war.minerals).toBeCloseTo(baseline.minerals * 1.1)
    expect(war.energy).toBeCloseTo(baseline.energy * 1.1)
    expect(war.food).toBeCloseTo(baseline.food)
    expect(war.credits).toBeCloseTo(baseline.credits * 0.95)
  })

  it('scales martial law across all resources', () => {
    const planet = HOME()
    const baseline = calculateProduction([planet], NO_MODS)
    const law = calculateProduction([planet], NO_MODS, 'standard', 'martial-law')
    for (const key of LEDGER_RESOURCES) {
      expect(law[key]).toBeCloseTo(baseline[key] * 0.95)
    }
  })

  it('scales free markets credits and food only', () => {
    const planet = HOME()
    const baseline = calculateProduction([planet], NO_MODS)
    const markets = calculateProduction([planet], NO_MODS, 'standard', 'free-markets')
    expect(markets.credits).toBeCloseTo(baseline.credits * 1.1)
    expect(markets.food).toBeCloseTo(baseline.food * 0.95)
    expect(markets.minerals).toBeCloseTo(baseline.minerals)
    expect(markets.energy).toBeCloseTo(baseline.energy)
  })

  it('keeps bread and circuses production neutral', () => {
    const planet = HOME()
    const baseline = calculateProduction([planet], NO_MODS)
    const bread = calculateProduction([planet], NO_MODS, 'standard', 'bread-and-circuses')
    expect(bread).toEqual(baseline)
  })
})

describe('imperial edict contentment', () => {
  const stableCtx = {
    planets: [playerPlanetWithBuildings([], { id: 'p', owner: 'player' })],
    empireNetFood: 1,
    empireNetCredits: 1,
    mods: NO_MODS,
  }

  it('applies war economy and martial law contentment deltas', () => {
    const planet = playerPlanetWithBuildings([], { id: 'p' })
    expect(edictContentmentFactor('war-economy')?.delta).toBe(-5)
    expect(edictContentmentFactor('martial-law')?.delta).toBe(-3)
    const warTarget = getContentmentTarget(planet, {
      ...stableCtx,
      imperialEdict: 'war-economy',
    })
    const baseTarget = getContentmentTarget(planet, stableCtx)
    expect(warTarget).toBe(baseTarget - 5)
  })

  it('omits bread and circuses bonus when not affordable', () => {
    expect(edictContentmentFactor('bread-and-circuses', false)).toBeNull()
    expect(edictContentmentFactor('bread-and-circuses', true)?.delta).toBe(6)
  })

  it('floors contentment under martial law', () => {
    const planet = playerPlanetWithBuildings([], { id: 'p' })
    const target = getContentmentTarget(planet, {
      planets: [],
      empireNetFood: -5,
      empireNetCredits: -5,
      mods: NO_MODS,
      imperialEdict: 'martial-law',
    })
    expect(target).toBeGreaterThanOrEqual(MARTIAL_LAW_CONTENTMENT_FLOOR)
    expect(
      applyEdictContentmentFloor(DEFAULT_CONTENTMENT - 40, 'martial-law', 'player')
    ).toBe(MARTIAL_LAW_CONTENTMENT_FLOOR)
  })
})

describe('edict enactment cost and cooldown', () => {
  it('charges 80 credits except when rescinding to None', () => {
    expect(enactEdictCreditCost('none', 'war-economy', 0)).toBe(EDICT_CHANGE_CREDIT_COST)
    expect(enactEdictCreditCost('war-economy', 'none', 0)).toBe(0)
    expect(enactEdictCreditCost('none', 'free-markets', 3)).toBeNull()
  })

  it('checks affordability', () => {
    expect(canAffordEdictChange('none', 'war-economy', 0, 79)).toBe(false)
    expect(canAffordEdictChange('none', 'war-economy', 0, 80)).toBe(true)
    expect(canAffordEdictChange('war-economy', 'none', 0, 0)).toBe(true)
  })

  it('formats effect summaries', () => {
    expect(formatEdictEffectSummary('none')).toMatch(/unchanged/i)
    expect(formatEdictEffectSummary('war-economy')).toMatch(/\+10%/)
    expect(formatEdictEffectSummary('bread-and-circuses')).toContain(
      String(BREAD_AND_CIRCUSES_CYCLE_COST)
    )
  })

  it('normalizes missing save fields', () => {
    expect(normalizeImperialEdict(undefined)).toBe('none')
    expect(normalizeEdictCooldown(undefined)).toBe(0)
    expect(normalizeEdictCooldown(-2)).toBe(0)
  })

  it('migrates older saves without edict fields', () => {
    const initial = createInitialState()
    const merged = mergePersistedSave(
      { empireName: 'Legacy Mandate', planets: initial.planets },
      initial
    )
    expect(merged.imperialEdict).toBe('none')
    expect(merged.edictCooldownCycles).toBe(0)
  })
})

describe('ledger totals with edicts', () => {
  it('matches calculateResourceCycleDeltas under war economy', () => {
    const planet = HOME()
    const ledger = buildEconomyLedger([planet], NO_MODS, 'standard', 'war-economy')
    const cycle = calculateResourceCycleDeltas([planet], NO_MODS, 'standard', 'war-economy')
    for (const resource of LEDGER_RESOURCES) {
      expect(ledger.cycle.production[resource]).toBeCloseTo(cycle.production[resource])
    }
    expect(ledger.empireMultipliers.edictMineralMult).toBe(1.1)
    expect(ledger.empireMultipliers.edictCreditMult).toBe(0.95)
  })
})

describe('bread and circuses affordability', () => {
  it('requires at least the cycle levy in credits after production', () => {
    expect(breadAndCircusesAffordable(BREAD_AND_CIRCUSES_CYCLE_COST - 1)).toBe(false)
    expect(breadAndCircusesAffordable(BREAD_AND_CIRCUSES_CYCLE_COST)).toBe(true)
  })
})

describe('edict cooldown constant', () => {
  it('matches mandate design', () => {
    expect(EDICT_CHANGE_COOLDOWN_CYCLES).toBe(5)
  })
})
