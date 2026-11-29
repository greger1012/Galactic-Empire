import { describe, expect, it } from 'vitest'
import { buildEconomyLedger } from './economyLedger'
import { calculatePlanetDefense, calculateProduction } from './engine'
import { getContentmentFactors } from './contentment'
import { getTechModifiers } from './research'
import { mergePersistedSave } from './saveFile'
import { createInitialState } from './initialState'
import { makePlanet, playerPlanetWithBuildings } from './testFixtures'
import {
  BASTION_SHIELD_DEFENSE_BONUS,
  GREAT_WORK_PRODUCTION_MULT,
  canAffordGreatWork,
  getGreatWorkCost,
  getGreatWorkStartBlockReason,
  greatWorkCancelRefund,
  greatWorkDefenseBonus,
  greatWorkProductionMults,
  greatWorkResourceMult,
  isGreatWorkComplete,
  isGreatWorkInProgress,
  migratePlanetsGreatWorks,
  planetCanStartGreatWork,
  tickPlanetGreatWork,
  type GreatWorkId,
} from './greatWorks'

describe('great work commissioning', () => {
  const planet = playerPlanetWithBuildings([])

  it('requires full upfront cost to be affordable', () => {
    const cost = getGreatWorkCost('orbital-foundry')
    expect(cost.minerals).toBe(300)
    expect(cost.energy).toBe(150)
    expect(
      canAffordGreatWork(
        { minerals: 300, energy: 150, food: 0, credits: 0, alloys: 0 },
        'orbital-foundry'
      )
    ).toBe(true)
    expect(
      canAffordGreatWork({ minerals: 299, energy: 150, food: 0, credits: 0, alloys: 0 }, 'orbital-foundry')
    ).toBe(false)
  })

  it('blocks start when unaffordable or slot taken', () => {
    expect(
      getGreatWorkStartBlockReason(
        planet,
        { minerals: 50, energy: 50, food: 0, credits: 0, alloys: 0 },
        'orbital-foundry'
      )
    ).toMatch(/Insufficient/)
    const busy = { ...planet, greatWorkId: 'void-exchange' as GreatWorkId, greatWorkCyclesRemaining: 3 }
    expect(
      getGreatWorkStartBlockReason(
        busy,
        { minerals: 500, energy: 500, food: 500, credits: 500, alloys: 0 },
        'orbital-foundry'
      )
    ).toMatch(/already under construction/)
    const done = { ...planet, greatWorkId: 'void-exchange' as GreatWorkId }
    expect(
      getGreatWorkStartBlockReason(
        done,
        { minerals: 500, energy: 500, food: 500, credits: 500, alloys: 0 },
        'orbital-foundry'
      )
    ).toMatch(/completed/)
  })

  it('allows only one project slot per planet', () => {
    expect(planetCanStartGreatWork(planet)).toBe(true)
    expect(planetCanStartGreatWork({ ...planet, greatWorkId: 'bastion-shield' })).toBe(false)
  })
})

describe('great work progress', () => {
  it('ticks down each cycle and completes', () => {
    let planet = playerPlanetWithBuildings([], {
      greatWorkId: 'hydroponic-arcology',
      greatWorkCyclesRemaining: 2,
    })
    const step = tickPlanetGreatWork(planet)
    expect(step.patch.greatWorkCyclesRemaining).toBe(1)
    planet = { ...planet, ...step.patch }
    const done = tickPlanetGreatWork(planet)
    expect(done.completed?.id).toBe('hydroponic-arcology')
    expect(done.patch.greatWorkCyclesRemaining).toBeUndefined()
    planet = { ...planet, ...done.patch }
    expect(isGreatWorkComplete(planet)).toBe(true)
    expect(isGreatWorkInProgress(planet)).toBe(false)
  })

  it('refunds half the cost on cancel', () => {
    const refund = greatWorkCancelRefund('void-exchange')
    expect(refund.credits).toBe(125)
    expect(refund.energy).toBe(50)
  })
})

describe('great work effects', () => {
  const mods = getTechModifiers([])

  it('is neutral without a completed work', () => {
    const planet = playerPlanetWithBuildings([{ type: 'extractionHub', level: 1 }])
    expect(greatWorkProductionMults(planet)).toEqual({
      minerals: 1,
      energy: 1,
      food: 1,
      credits: 1,
      alloys: 1,
    })
    expect(greatWorkDefenseBonus(planet)).toBe(0)
    const baseDefense = calculatePlanetDefense(planet, mods)
    expect(calculatePlanetDefense(planet, mods)).toBe(baseDefense)
  })

  it('boosts minerals from Orbital Foundry', () => {
    const plain = playerPlanetWithBuildings([{ type: 'extractionHub', level: 1 }], { id: 'a' })
    const foundry = {
      ...plain,
      id: 'b',
      greatWorkId: 'orbital-foundry' as GreatWorkId,
    }
    expect(greatWorkResourceMult(foundry, 'minerals')).toBe(GREAT_WORK_PRODUCTION_MULT)
    expect(calculateProduction([plain], mods).minerals * GREAT_WORK_PRODUCTION_MULT).toBeCloseTo(
      calculateProduction([foundry], mods).minerals
    )
  })

  it('boosts food and contentment from Hydroponic Arcology', () => {
    const arcology = playerPlanetWithBuildings([{ type: 'hydroponics', level: 1 }], {
      greatWorkId: 'hydroponic-arcology',
    })
    expect(greatWorkResourceMult(arcology, 'food')).toBe(GREAT_WORK_PRODUCTION_MULT)
    const factors = getContentmentFactors(arcology, {
      planets: [arcology],
      empireNetFood: 1,
      empireNetCredits: 1,
      mods,
    })
    expect(factors.some((f) => f.label === 'Hydroponic Arcology' && f.delta === 3)).toBe(true)
  })

  it('boosts credits from Void Exchange', () => {
    const exchange = playerPlanetWithBuildings([{ type: 'commandCenter', level: 1 }], {
      greatWorkId: 'void-exchange',
    })
    expect(greatWorkResourceMult(exchange, 'credits')).toBe(GREAT_WORK_PRODUCTION_MULT)
  })

  it('adds aegis from Bastion Shield', () => {
    const bastion = playerPlanetWithBuildings([], { greatWorkId: 'bastion-shield' })
    const plain = playerPlanetWithBuildings([], { id: 'plain' })
    expect(
      calculatePlanetDefense(bastion, mods) - calculatePlanetDefense(plain, mods)
    ).toBe(BASTION_SHIELD_DEFENSE_BONUS)
  })
})

describe('ledger totals with great works', () => {
  it('matches production when a great work is complete', () => {
    const foundry = playerPlanetWithBuildings([{ type: 'extractionHub', level: 2 }], {
      greatWorkId: 'orbital-foundry',
    })
    const ledger = buildEconomyLedger([foundry])
    const production = calculateProduction([foundry])
    expect(ledger.totals.finalOutput.minerals).toBeCloseTo(production.minerals)
    expect(ledger.rows[0].multipliers.greatWork.minerals).toBe(GREAT_WORK_PRODUCTION_MULT)
  })
})

describe('migratePlanetsGreatWorks', () => {
  it('strips progress when the world is not player-held', () => {
    const lost = makePlanet({
      id: 'lost',
      owner: 'enemy',
      greatWorkId: 'bastion-shield',
      greatWorkCyclesRemaining: 4,
    })
    const [migrated] = migratePlanetsGreatWorks([lost])
    expect(migrated.greatWorkId).toBeUndefined()
    expect(migrated.greatWorkCyclesRemaining).toBeUndefined()
  })

  it('loads older saves with no great work fields', () => {
    const home = createInitialState().planets.find((p) => p.owner === 'player')
    if (!home) throw new Error('missing home')
    const merged = mergePersistedSave(
      { planets: [{ ...home, greatWorkId: undefined, greatWorkCyclesRemaining: undefined }] },
      createInitialState()
    )
    const restored = merged.planets.find((p) => p.id === home.id)
    expect(restored?.greatWorkId).toBeUndefined()
    expect(restored?.greatWorkCyclesRemaining).toBeUndefined()
  })
})
