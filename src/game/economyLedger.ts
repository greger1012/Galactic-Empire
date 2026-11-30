import {
  BUILDING_INFO,
  PLANET_TYPE_INFO,
} from './constants'
import {
  contentmentProductionMult,
  getContentmentFactors,
  getContentmentLabel,
  resolvePlanetContentment,
  type ContentmentFactor,
  type ContentmentLabel,
} from './contentment'
import { isHomeworld } from './insurrection'
import { resolveWarWeariness } from './warWeariness'
import { occupationProductionMult } from './conquestReprisal'
import { getTechModifiers, type TechModifiers } from './research'
import {
  breadAndCircusesAffordable,
  DEFAULT_IMPERIAL_EDICT,
  edictEmpireResourceMult,
  type ImperialEdict,
} from './edicts'
import { DEFAULT_TITHE_RATE, type TitheRate, titheCreditMultiplier } from './tithe'
import {
  LOAN_REPAYMENT_LEDGER_LABEL,
  type TreasuryActiveLoan,
  loanRepaymentLedgerCredits,
} from './treasuryLoans'
import { greatWorkProductionMults } from './greatWorks'
import { defenseGridUpkeepCredits } from './borderRaids'
import { garrisonUpkeepCredits } from './insurrection'
import {
  designationResourceMult,
  designationRetoolingMult,
  resolvePlanetDesignation,
  WORLD_DESIGNATION_LABELS,
} from './worldDesignation'
import type { Planet, ProductionRates, Resources } from './types'

export const LEDGER_RESOURCES: (keyof ProductionRates)[] = [
  'minerals',
  'energy',
  'food',
  'credits',
  'alloys',
]

export function emptyProductionRates(): ProductionRates {
  return { minerals: 0, energy: 0, food: 0, credits: 0, alloys: 0 }
}

export interface PlanetLedgerMultipliers {
  occupation: number
  contentment: number
  retooling: number
  designation: ProductionRates
  greatWork: ProductionRates
  combinedPlanet: number
}

export interface EconomyLedgerPlanetRow {
  planetId: string
  planetName: string
  designationLabel: string
  contentmentLabel: ContentmentLabel
  contentmentValue: number
  baseOutput: ProductionRates
  multipliers: PlanetLedgerMultipliers
  preEmpireOutput: ProductionRates
  finalOutput: ProductionRates
  consumption: ProductionRates
  net: ProductionRates
}

export interface EconomyLedgerEmpireMultipliers {
  mineralMult: number
  energyMult: number
  foodMult: number
  creditMult: number
  titheCreditMult: number
  edictMineralMult: number
  edictEnergyMult: number
  edictFoodMult: number
  edictCreditMult: number
  edictAlloyMult: number
}

export interface EconomyLedgerTotals {
  baseOutput: ProductionRates
  preEmpireOutput: ProductionRates
  finalOutput: ProductionRates
  consumption: ProductionRates
  net: ProductionRates
}

export interface EconomyLedgerHighlights {
  topProducerId: Partial<Record<keyof ProductionRates, string>>
  topDrainId: Partial<Record<keyof ProductionRates, string>>
}

export interface EconomyLedgerCycle {
  production: ProductionRates
  consumption: ProductionRates
  net: ProductionRates
}

export interface EconomyLedgerEmpireOverhead {
  label: string
  consumption: ProductionRates
}

export interface EconomyLedgerContentmentOptions {
  warWeariness?: number
  treasuryDefaultContentmentCycles?: number
}

const EMPIRE_WIDE_CONTENTMENT_FACTOR_IDS = new Set([
  'food',
  'food-surplus',
  'credits',
  'credits-surplus',
  'war',
  'tithe',
  'treasury-default',
  'war-weariness',
])

export function filterEmpireWideContentmentFactors(factors: ContentmentFactor[]): ContentmentFactor[] {
  return factors.filter((factor) => EMPIRE_WIDE_CONTENTMENT_FACTOR_IDS.has(factor.id))
}

export interface EconomyLedger {
  rows: EconomyLedgerPlanetRow[]
  empireMultipliers: EconomyLedgerEmpireMultipliers
  totals: EconomyLedgerTotals
  highlights: EconomyLedgerHighlights
  cycle: EconomyLedgerCycle
  empireOverheads: EconomyLedgerEmpireOverhead[]
  /** Empire-wide populace drift pressures (homeworld sample). */
  empireContentmentDrift: ContentmentFactor[]
  warWeariness: number
  /** Share (0–1) of alloy foundry inputs the stockpile can cover this cycle. */
  foundryInputRatio: number
}

function empireMultForResource(
  resource: keyof ProductionRates,
  mods: TechModifiers,
  titheCreditMult: number,
  imperialEdict: ImperialEdict
): number {
  const edictMult = edictEmpireResourceMult(imperialEdict, resource)
  if (resource === 'minerals') return mods.mineralMult * edictMult
  if (resource === 'energy') return mods.energyMult * edictMult
  if (resource === 'food') return mods.foodMult * edictMult
  if (resource === 'alloys') return edictMult
  return mods.creditMult * titheCreditMult * edictMult
}

export function computePlanetConsumption(planet: Planet, foundryInputRatio = 1): ProductionRates {
  const consumption = emptyProductionRates()
  if (planet.owner !== 'player') return consumption

  const typeInfo = PLANET_TYPE_INFO[planet.type]
  const foodDemandMultiplier = 1 + (1 - typeInfo.survivability) * 1.5

  for (const building of planet.buildings) {
    const info = BUILDING_INFO[building.type]
    if (info.consumes) {
      const scale = info.inputLimited ? foundryInputRatio : 1
      for (const [key, value] of Object.entries(info.consumes)) {
        consumption[key as keyof ProductionRates] += value * building.level * scale
      }
    }
  }

  consumption.food += Math.ceil((planet.population / 1000) * foodDemandMultiplier)
  consumption.credits += garrisonUpkeepCredits(planet)
  consumption.credits += defenseGridUpkeepCredits(planet)
  return consumption
}

/** Full-rate inputs wanted by input-limited buildings (alloy foundries) on one world. */
export function computePlanetFoundryDemand(planet: Planet): ProductionRates {
  const demand = emptyProductionRates()
  if (planet.owner !== 'player') return demand
  for (const building of planet.buildings) {
    const info = BUILDING_INFO[building.type]
    if (!info.inputLimited || !info.consumes) continue
    for (const [key, value] of Object.entries(info.consumes)) {
      demand[key as keyof ProductionRates] += value * building.level
    }
  }
  return demand
}

export function computePlanetPreEmpireProduction(
  planet: Planet,
  foundryInputRatio = 1
): {
  baseOutput: ProductionRates
  multipliers: PlanetLedgerMultipliers
  preEmpireOutput: ProductionRates
} {
  const baseOutput = emptyProductionRates()
  const preEmpireOutput = emptyProductionRates()

  if (planet.owner !== 'player') {
    return {
      baseOutput,
      multipliers: {
        occupation: 1,
        contentment: 1,
        retooling: 1,
        designation: emptyProductionRates(),
        greatWork: emptyProductionRates(),
        combinedPlanet: 1,
      },
      preEmpireOutput,
    }
  }

  const typeInfo = PLANET_TYPE_INFO[planet.type]
  const occupation = occupationProductionMult(planet)
  const contentment = contentmentProductionMult(planet)
  const retooling = designationRetoolingMult(planet)
  const combinedPlanet = occupation * contentment * retooling

  const designation: ProductionRates = {
    minerals: designationResourceMult(planet, 'minerals'),
    energy: designationResourceMult(planet, 'energy'),
    food: designationResourceMult(planet, 'food'),
    credits: designationResourceMult(planet, 'credits'),
    alloys: designationResourceMult(planet, 'alloys'),
  }
  const greatWork = greatWorkProductionMults(planet)

  for (const building of planet.buildings) {
    const info = BUILDING_INFO[building.type]
    if (!info.produces) continue
    for (const [key, value] of Object.entries(info.produces)) {
      const resource = key as keyof ProductionRates
      let amount = value * building.level
      if (info.inputLimited) amount *= foundryInputRatio
      if (resource === 'minerals') amount *= typeInfo.mineralBonus
      if (resource === 'energy') amount *= typeInfo.energyBonus
      if (resource === 'food') amount *= typeInfo.foodBonus
      if (resource === 'credits') amount *= typeInfo.creditBonus
      amount *= designation[resource]
      amount *= greatWork[resource]
      baseOutput[resource] += amount
      preEmpireOutput[resource] += amount * combinedPlanet
    }
  }

  if (typeInfo.strategicBonus > 0) {
    const creditBase = (typeInfo.strategicBonus / 5) * designation.credits * greatWork.credits
    baseOutput.credits += creditBase
    preEmpireOutput.credits += creditBase * combinedPlanet
  }

  return {
    baseOutput,
    multipliers: { occupation, contentment, retooling, designation, greatWork, combinedPlanet },
    preEmpireOutput,
  }
}

/**
 * Alloy foundries draw inputs from what the empire holds after this cycle's other production
 * and upkeep. Without a stockpile the inputs are treated as fully covered.
 */
export function computeFoundryInputRatio(
  planets: Planet[],
  mods: TechModifiers = getTechModifiers([]),
  titheRate: TitheRate = DEFAULT_TITHE_RATE,
  imperialEdict: ImperialEdict = DEFAULT_IMPERIAL_EDICT,
  stockpile?: Resources
): number {
  if (!stockpile) return 1
  const titheCreditMult = titheCreditMultiplier(titheRate)
  const demand = emptyProductionRates()
  const preEmpire = emptyProductionRates()
  const otherConsumption = emptyProductionRates()

  for (const planet of planets) {
    if (planet.owner !== 'player') continue
    const planetDemand = computePlanetFoundryDemand(planet)
    const planetOutput = computePlanetPreEmpireProduction(planet, 0).preEmpireOutput
    const planetUse = computePlanetConsumption(planet, 0)
    for (const resource of LEDGER_RESOURCES) {
      demand[resource] += planetDemand[resource]
      preEmpire[resource] += planetOutput[resource]
      otherConsumption[resource] += planetUse[resource]
    }
  }

  let ratio = 1
  for (const resource of LEDGER_RESOURCES) {
    if (demand[resource] <= 0) continue
    const empireMult = empireMultForResource(resource, mods, titheCreditMult, imperialEdict)
    const available =
      (stockpile[resource] ?? 0) + preEmpire[resource] * empireMult - otherConsumption[resource]
    ratio = Math.min(ratio, Math.max(0, available) / demand[resource])
  }
  return ratio
}

export function foundryInputShortageMessage(ratio: number): string {
  return `Alloy foundries are short of adamant or lumin — output cut to ${Math.round(
    ratio * 100
  )}% until the stockpile can cover their inputs.`
}

export function buildEconomyLedger(
  planets: Planet[],
  mods: TechModifiers = getTechModifiers([]),
  titheRate: TitheRate = DEFAULT_TITHE_RATE,
  imperialEdict: ImperialEdict = DEFAULT_IMPERIAL_EDICT,
  stockpile?: Resources,
  treasuryLoan?: TreasuryActiveLoan | null,
  contentmentOptions?: EconomyLedgerContentmentOptions
): EconomyLedger {
  const foundryInputRatio = computeFoundryInputRatio(
    planets,
    mods,
    titheRate,
    imperialEdict,
    stockpile
  )
  const titheCreditMult = titheCreditMultiplier(titheRate)
  const empireMultipliers: EconomyLedgerEmpireMultipliers = {
    mineralMult: mods.mineralMult,
    energyMult: mods.energyMult,
    foodMult: mods.foodMult,
    creditMult: mods.creditMult,
    titheCreditMult,
    edictMineralMult: edictEmpireResourceMult(imperialEdict, 'minerals'),
    edictEnergyMult: edictEmpireResourceMult(imperialEdict, 'energy'),
    edictFoodMult: edictEmpireResourceMult(imperialEdict, 'food'),
    edictCreditMult: edictEmpireResourceMult(imperialEdict, 'credits'),
    edictAlloyMult: edictEmpireResourceMult(imperialEdict, 'alloys'),
  }

  const rows: EconomyLedgerPlanetRow[] = []
  const totals = {
    baseOutput: emptyProductionRates(),
    preEmpireOutput: emptyProductionRates(),
    finalOutput: emptyProductionRates(),
    consumption: emptyProductionRates(),
    net: emptyProductionRates(),
  }

  for (const planet of planets) {
    if (planet.owner !== 'player') continue

    const { baseOutput, multipliers, preEmpireOutput } = computePlanetPreEmpireProduction(
      planet,
      foundryInputRatio
    )
    const consumption = computePlanetConsumption(planet, foundryInputRatio)
    const finalOutput = emptyProductionRates()
    const net = emptyProductionRates()

    for (const resource of LEDGER_RESOURCES) {
      const empireMult = empireMultForResource(resource, mods, titheCreditMult, imperialEdict)
      finalOutput[resource] = preEmpireOutput[resource] * empireMult
      net[resource] = finalOutput[resource] - consumption[resource]

      totals.baseOutput[resource] += baseOutput[resource]
      totals.preEmpireOutput[resource] += preEmpireOutput[resource]
      totals.consumption[resource] += consumption[resource]
    }

    const designationId = resolvePlanetDesignation(planet)
    const contentmentValue = resolvePlanetContentment(planet)

    rows.push({
      planetId: planet.id,
      planetName: planet.name,
      designationLabel: WORLD_DESIGNATION_LABELS[designationId],
      contentmentLabel: getContentmentLabel(contentmentValue),
      contentmentValue,
      baseOutput,
      multipliers,
      preEmpireOutput,
      finalOutput,
      consumption,
      net,
    })
  }

  // Empire multipliers scale the summed output; row finalOutput sums may differ by float rounding.
  for (const resource of LEDGER_RESOURCES) {
    const empireMult = empireMultForResource(resource, mods, titheCreditMult, imperialEdict)
    totals.finalOutput[resource] = totals.preEmpireOutput[resource] * empireMult
    totals.net[resource] = totals.finalOutput[resource] - totals.consumption[resource]
  }

  const empireOverheads: EconomyLedgerEmpireOverhead[] = []
  const creditsBeforeLoan =
    (stockpile?.credits ?? 0) + totals.net.credits
  const loanRepayment = loanRepaymentLedgerCredits(treasuryLoan, creditsBeforeLoan)
  if (loanRepayment > 0) {
    const overheadConsumption = emptyProductionRates()
    overheadConsumption.credits = loanRepayment
    empireOverheads.push({
      label: LOAN_REPAYMENT_LEDGER_LABEL,
      consumption: overheadConsumption,
    })
    totals.consumption.credits += loanRepayment
    totals.net.credits -= loanRepayment
  }

  const cycle: EconomyLedgerCycle = {
    production: { ...totals.finalOutput },
    consumption: { ...totals.consumption },
    net: { ...totals.net },
  }

  const highlights: EconomyLedgerHighlights = {
    topProducerId: {},
    topDrainId: {},
  }

  for (const resource of LEDGER_RESOURCES) {
    let bestProd = -Infinity
    let bestProdId: string | undefined
    let bestDrain = -Infinity
    let bestDrainId: string | undefined

    for (const row of rows) {
      if (row.finalOutput[resource] > bestProd) {
        bestProd = row.finalOutput[resource]
        bestProdId = row.planetId
      }
      if (row.consumption[resource] > bestDrain) {
        bestDrain = row.consumption[resource]
        bestDrainId = row.planetId
      }
    }

    if (bestProdId != null && bestProd > 0) highlights.topProducerId[resource] = bestProdId
    if (bestDrainId != null && bestDrain > 0) highlights.topDrainId[resource] = bestDrainId
  }

  const warWeariness = resolveWarWeariness({ warWeariness: contentmentOptions?.warWeariness })
  const referencePlanet =
    planets.find((planet) => isHomeworld(planet)) ?? planets.find((planet) => planet.owner === 'player')
  const breadAndCircusesActive =
    imperialEdict === 'bread-and-circuses' &&
    breadAndCircusesAffordable(stockpile?.credits ?? 0)
  let empireContentmentDrift: ContentmentFactor[] = []
  if (referencePlanet) {
    empireContentmentDrift = filterEmpireWideContentmentFactors(
      getContentmentFactors(referencePlanet, {
        planets,
        empireNetFood: cycle.net.food,
        empireNetCredits: cycle.net.credits,
        mods,
        titheRate,
        imperialEdict: imperialEdict ?? DEFAULT_IMPERIAL_EDICT,
        breadAndCircusesActive,
        treasuryDefaultContentmentCycles: contentmentOptions?.treasuryDefaultContentmentCycles,
        warWeariness,
      })
    )
  }

  return {
    rows,
    empireMultipliers,
    totals,
    highlights,
    cycle,
    empireOverheads,
    empireContentmentDrift,
    warWeariness,
    foundryInputRatio,
  }
}
