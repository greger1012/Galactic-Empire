import {
  BREAD_AND_CIRCUSES_CYCLE_COST,
  DEFAULT_IMPERIAL_EDICT,
  breadAndCircusesAffordable,
  type ImperialEdict,
} from './edicts'
import { LEDGER_RESOURCES } from './economyLedger'
import { calculateResourceCycleDeltas } from './engine'
import { LORE } from './lore'
import { getTechModifiers, type TechModifiers } from './research'
import { DEFAULT_TITHE_RATE, type TitheRate } from './tithe'
import type { Planet, ResourceType, Resources } from './types'
import { processLoanCyclePayment, type TreasuryActiveLoan } from './treasuryLoans'
import { DEFAULT_STRATEGIC_RESERVE_FLOORS, normalizeStrategicReserveFloors } from './strategicReserves'

export const STOCKPILE_FORECAST_CYCLES = 10

export const FORECAST_DISCLAIMER =
  'Projection holds the mandate steady — no border raids, revolts, or other stochastic shocks.'

export interface StockpileForecastTickContext {
  planets: Planet[]
  mods?: TechModifiers
  titheRate?: TitheRate
  imperialEdict?: ImperialEdict
}

export interface StockpileForecastInput extends StockpileForecastTickContext {
  stockpile: Resources
  treasuryLoan?: TreasuryActiveLoan | null
  strategicReserveFloors?: Resources
}

export interface StockpileForecastSnapshot {
  cycleOffset: number
  stockpile: Resources
}

export interface StockpileRunwayWarning {
  resource: ResourceType
  label: string
  cycle: number
  message: string
}

export interface StockpileForecast {
  horizon: number
  snapshots: StockpileForecastSnapshot[]
  warnings: StockpileRunwayWarning[]
  disclaimer: string
}

function resolveForecastContext(input: StockpileForecastTickContext) {
  return {
    planets: input.planets,
    mods: input.mods ?? getTechModifiers([]),
    titheRate: input.titheRate ?? DEFAULT_TITHE_RATE,
    imperialEdict: input.imperialEdict ?? DEFAULT_IMPERIAL_EDICT,
  }
}

/**
 * One mandate-cycle resource update — mirrors `advanceTick` stockpile accounting
 * (foundry input limits, garrison and defense grid upkeep, loan installments, edict levy).
 * Does not mutate planets or other game state.
 */
export function simulateEngineStockpileTick(
  stockpile: Resources,
  treasuryLoan: TreasuryActiveLoan | null | undefined,
  input: StockpileForecastTickContext,
  options?: { clamp?: boolean }
): { stockpile: Resources; treasuryLoan: TreasuryActiveLoan | null; raw: Resources } {
  const clamp = options?.clamp !== false
  const ctx = resolveForecastContext(input)

  const { net: netProduction } = calculateResourceCycleDeltas(
    ctx.planets,
    ctx.mods,
    ctx.titheRate,
    ctx.imperialEdict,
    stockpile,
    null
  )

  let creditsAfterPlanetCycle = stockpile.credits + netProduction.credits
  let loan = treasuryLoan ?? null

  if (loan) {
    const loanResult = processLoanCyclePayment(loan, creditsAfterPlanetCycle)
    creditsAfterPlanetCycle = loanResult.creditsAfter
    loan = loanResult.loan
  }

  const raw: Resources = {
    minerals: stockpile.minerals + netProduction.minerals,
    energy: stockpile.energy + netProduction.energy,
    food: stockpile.food + netProduction.food,
    credits: creditsAfterPlanetCycle,
    alloys: stockpile.alloys + netProduction.alloys,
  }

  if (
    ctx.imperialEdict === 'bread-and-circuses' &&
    breadAndCircusesAffordable(raw.credits)
  ) {
    raw.credits -= BREAD_AND_CIRCUSES_CYCLE_COST
  }

  const next: Resources = clamp
    ? {
        minerals: Math.max(0, raw.minerals),
        energy: Math.max(0, raw.energy),
        food: Math.max(0, raw.food),
        credits: Math.max(0, raw.credits),
        alloys: Math.max(0, raw.alloys),
      }
    : { ...raw }

  return { stockpile: next, treasuryLoan: loan, raw }
}

export function buildStockpileForecast(input: StockpileForecastInput): StockpileForecast {
  const warnings: StockpileRunwayWarning[] = []
  const warnedDry = new Set<ResourceType>()
  const warnedReserve = new Set<ResourceType>()
  const reserveFloors = normalizeStrategicReserveFloors(
    input.strategicReserveFloors ?? DEFAULT_STRATEGIC_RESERVE_FLOORS
  )

  const snapshots: StockpileForecastSnapshot[] = [
    { cycleOffset: 0, stockpile: { ...input.stockpile } },
  ]

  let stockpile = { ...input.stockpile }
  let loan = input.treasuryLoan ?? null

  const flagReserveWarnings = (cycle: number, levels: Resources) => {
    for (const resource of LEDGER_RESOURCES) {
      const floor = reserveFloors[resource] ?? 0
      if (floor <= 0 || warnedReserve.has(resource)) continue
      const amount = levels[resource] ?? 0
      if (amount < floor) {
        warnedReserve.add(resource)
        const label = LORE.resourceLabels[resource]
        warnings.push({
          resource,
          label,
          cycle,
          message: `${label} falls below reserve floor (${floor}) in ${cycle} cycle${cycle === 1 ? '' : 's'}.`,
        })
      }
    }
  }

  flagReserveWarnings(0, input.stockpile)

  for (let cycle = 1; cycle <= STOCKPILE_FORECAST_CYCLES; cycle++) {
    const { raw } = simulateEngineStockpileTick(stockpile, loan, input, { clamp: false })

    for (const resource of LEDGER_RESOURCES) {
      if (!warnedDry.has(resource) && raw[resource] < 0) {
        warnedDry.add(resource)
        const label = LORE.resourceLabels[resource]
        warnings.push({
          resource,
          label,
          cycle,
          message: `${label} runs dry in ${cycle} cycle${cycle === 1 ? '' : 's'}.`,
        })
      }
    }

    const stepped = simulateEngineStockpileTick(stockpile, loan, input)
    stockpile = stepped.stockpile
    loan = stepped.treasuryLoan
    flagReserveWarnings(cycle, stockpile)
    snapshots.push({ cycleOffset: cycle, stockpile: { ...stockpile } })
  }

  return {
    horizon: STOCKPILE_FORECAST_CYCLES,
    snapshots,
    warnings,
    disclaimer: FORECAST_DISCLAIMER,
  }
}

export function forecastSnapshotAt(
  forecast: StockpileForecast,
  cycleOffset: number
): StockpileForecastSnapshot | undefined {
  return forecast.snapshots.find((s) => s.cycleOffset === cycleOffset)
}