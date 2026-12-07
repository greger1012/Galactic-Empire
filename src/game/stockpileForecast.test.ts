import { describe, expect, it } from 'vitest'
import {
  buildStockpileForecast,
  simulateEngineStockpileTick,
  STOCKPILE_FORECAST_CYCLES,
} from './stockpileForecast'
import { computeLoanOffer, createActiveLoan } from './treasuryLoans'
import { getTechModifiers } from './research'
import { makePlanet, makeResources, playerPlanetWithBuildings } from './testFixtures'

describe('stockpile forecast — engine parity', () => {
  it('first projected cycle matches a single engine stockpile tick', () => {
    const planet = playerPlanetWithBuildings(
      [
        { type: 'extractionHub', level: 1 },
        { type: 'hydroponics', level: 1 },
        { type: 'alloyFoundry', level: 1 },
      ],
      { garrison: 2, defenseGrid: 1 }
    )
    const stockpile = makeResources({
      minerals: 40,
      energy: 30,
      food: 12,
      credits: 80,
      alloys: 5,
    })
    const loan = createActiveLoan(computeLoanOffer(200))

    const forecast = buildStockpileForecast({
      planets: [planet],
      stockpile,
      treasuryLoan: loan,
      mods: getTechModifiers([]),
    })

    const stepped = simulateEngineStockpileTick(stockpile, loan, {
      planets: [planet],
      mods: getTechModifiers([]),
    })

    expect(forecast.snapshots[1].stockpile).toEqual(stepped.stockpile)
  })

  it('reflects treasury loan payoff in later cycles', () => {
    const planet = playerPlanetWithBuildings([{ type: 'commandCenter', level: 2 }])
    const offer = computeLoanOffer(200)
    const loan = createActiveLoan(offer)
    loan.remainingBalance = offer.installmentPerCycle
    loan.cyclesRemaining = 1

    const rich = makeResources({ credits: 500 })
    const forecast = buildStockpileForecast({
      planets: [planet],
      stockpile: rich,
      treasuryLoan: loan,
    })

    let simulatedLoan: typeof loan | null = loan
    let stock = { ...rich }
    for (let i = 0; i < STOCKPILE_FORECAST_CYCLES; i++) {
      const step = simulateEngineStockpileTick(stock, simulatedLoan, { planets: [planet] })
      stock = step.stockpile
      simulatedLoan = step.treasuryLoan
      expect(step.stockpile).toEqual(forecast.snapshots[i + 1].stockpile)
      if (i === 0) {
        expect(step.treasuryLoan).toBeNull()
      }
    }
  })
})

describe('stockpile forecast — runway warnings', () => {
  it('flags the first cycle sustenance would go negative', () => {
    const drain = playerPlanetWithBuildings([], {
      type: 'desert',
      population: 8000,
    })
    const stockpile = makeResources({ food: 3 })

    const forecast = buildStockpileForecast({
      planets: [drain],
      stockpile,
    })

    expect(forecast.warnings.some((w) => w.resource === 'food' && w.cycle === 1)).toBe(true)
    expect(forecast.warnings[0].message).toMatch(/Sustenance runs dry in 1 cycle/)
  })

  it('reports a later cycle when stockpile buffers shortfall', () => {
    const planet = playerPlanetWithBuildings([{ type: 'shipyard', level: 5 }])
    const stockpile = makeResources({ energy: 12 })

    const forecast = buildStockpileForecast({ planets: [planet], stockpile })
    const warning = forecast.warnings.find((w) => w.resource === 'energy')
    expect(warning).toBeDefined()
    expect(warning!.cycle).toBeGreaterThan(1)
  })
})

describe('stockpile forecast — scheduled upkeep', () => {
  it('includes garrison and defense grid credit drains', () => {
    const lean = playerPlanetWithBuildings([{ type: 'commandCenter', level: 1 }], {
      garrison: 3,
      defenseGrid: 2,
    })
    const stockpile = makeResources({ credits: 20 })

    const bare = buildStockpileForecast({
      planets: [playerPlanetWithBuildings([{ type: 'commandCenter', level: 1 }])],
      stockpile,
    })
    const burdened = buildStockpileForecast({ planets: [lean], stockpile })

    expect(burdened.snapshots[1].stockpile.credits).toBeLessThan(
      bare.snapshots[1].stockpile.credits
    )
  })

  it('steps foundry input limits as adamant and lumin run down', () => {
    const foundry = playerPlanetWithBuildings([{ type: 'alloyFoundry', level: 2 }])
    const stockpile = makeResources({ minerals: 4, energy: 4, food: 50, credits: 50 })

    const forecast = buildStockpileForecast({ planets: [foundry], stockpile })
    const firstAlloys = forecast.snapshots[1].stockpile.alloys
    const fifthAlloys = forecast.snapshots[5].stockpile.alloys

    expect(firstAlloys).toBeGreaterThan(stockpile.alloys)
    expect(fifthAlloys - forecast.snapshots[4].stockpile.alloys).toBeLessThanOrEqual(
      firstAlloys - stockpile.alloys
    )
  })
})

describe('stockpile forecast — shape', () => {
  it('flags the first cycle a reserve floor is breached', () => {
    const planet = playerPlanetWithBuildings([{ type: 'commandCenter', level: 1 }])
    const stockpile = makeResources({ food: 40 })
    const forecast = buildStockpileForecast({
      planets: [planet],
      stockpile,
      strategicReserveFloors: makeResources({ food: 100 }),
    })
    const warning = forecast.warnings.find((w) => w.resource === 'food')
    expect(warning).toBeDefined()
    expect(warning!.cycle).toBe(0)
    expect(warning!.message).toMatch(/falls below reserve floor/i)
  })

  it('returns now plus ten forward snapshots', () => {
    const forecast = buildStockpileForecast({
      planets: [makePlanet({ id: 'p', owner: 'player' })],
      stockpile: makeResources(),
    })
    expect(forecast.snapshots).toHaveLength(STOCKPILE_FORECAST_CYCLES + 1)
    expect(forecast.snapshots[0].cycleOffset).toBe(0)
    expect(forecast.snapshots[STOCKPILE_FORECAST_CYCLES].cycleOffset).toBe(
      STOCKPILE_FORECAST_CYCLES
    )
    expect(forecast.disclaimer).toMatch(/border raids/i)
  })
})