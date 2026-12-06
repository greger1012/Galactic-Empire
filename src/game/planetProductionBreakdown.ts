import { BUILDING_INFO, PLANET_TYPE_INFO } from './constants'
import {
  computeFoundryInputRatio,
  computePlanetConsumption,
  LEDGER_RESOURCES,
  emptyProductionRates,
  type EconomyLedgerPlanetRow,
} from './economyLedger'
import {
  DEFAULT_IMPERIAL_EDICT,
  edictEmpireResourceMult,
  type ImperialEdict,
} from './edicts'
import { greatWorkProductionMults } from './greatWorks'
import { getTechModifiers, type TechModifiers } from './research'
import { DEFAULT_TITHE_RATE, titheCreditMultiplier, type TitheRate } from './tithe'
import {
  designationResourceMult,
  designationRetoolingMult,
} from './worldDesignation'
import {
  contentmentProductionMult,
  getContentmentLabel,
  resolvePlanetContentment,
} from './contentment'
import { occupationProductionMult } from './conquestReprisal'
import { defenseGridUpkeepCredits } from './borderRaids'
import { garrisonUpkeepCredits } from './insurrection'
import type { Planet, ProductionRates, Resources } from './types'

export type PlanetProductionBreakdownLineKind =
  | 'building'
  | 'strategic'
  | 'modifier'
  | 'consumption'
  | 'subtotal'
  | 'net'

export interface PlanetProductionBreakdownLine {
  kind: PlanetProductionBreakdownLineKind
  label: string
  values: ProductionRates
  /** Present for modifier rows that apply a scalar factor. */
  multiplier?: number
}

export interface PlanetProductionBreakdown {
  planetId: string
  lines: PlanetProductionBreakdownLine[]
  grossOutput: ProductionRates
  consumption: ProductionRates
  net: ProductionRates
}

export interface BuildPlanetProductionBreakdownParams {
  planet: Planet
  planets: Planet[]
  mods?: TechModifiers
  titheRate?: TitheRate
  imperialEdict?: ImperialEdict
  stockpile?: Resources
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

function multiplyRates(base: ProductionRates, factor: number): ProductionRates {
  const out = emptyProductionRates()
  for (const resource of LEDGER_RESOURCES) {
    out[resource] = base[resource] * factor
  }
  return out
}

function multiplyRatesPerResource(base: ProductionRates, factors: ProductionRates): ProductionRates {
  const out = emptyProductionRates()
  for (const resource of LEDGER_RESOURCES) {
    out[resource] = base[resource] * factors[resource]
  }
  return out
}

function subtractRates(a: ProductionRates, b: ProductionRates): ProductionRates {
  const out = emptyProductionRates()
  for (const resource of LEDGER_RESOURCES) {
    out[resource] = a[resource] - b[resource]
  }
  return out
}

function scaleRatesNegative(rates: ProductionRates): ProductionRates {
  const out = emptyProductionRates()
  for (const resource of LEDGER_RESOURCES) {
    out[resource] = rates[resource] > 0 ? -rates[resource] : rates[resource]
  }
  return out
}

function productionRatesEqual(a: ProductionRates, b: ProductionRates, tolerance = 1e-9): boolean {
  return LEDGER_RESOURCES.every((resource) => Math.abs(a[resource] - b[resource]) <= tolerance)
}

function applyTypeBonus(raw: ProductionRates, typeBonuses: ProductionRates): ProductionRates {
  const out = emptyProductionRates()
  for (const resource of LEDGER_RESOURCES) {
    out[resource] = raw[resource] * typeBonuses[resource]
  }
  return out
}

function formatMult(value: number): string {
  if (value === 1) return '×1'
  return `×${value.toFixed(2).replace(/\.?0+$/, '')}`
}

/** Formats a per-cycle resource amount for breakdown rows (+12, -3, or —). */
export function formatProductionBreakdownAmount(value: number): string {
  if (!Number.isFinite(value) || Math.abs(value) < 1e-9) {
    return '—'
  }
  const rounded = Math.round(value * 10) / 10
  if (Math.abs(rounded) < 1e-9) {
    return '—'
  }
  if (Number.isInteger(rounded)) {
    return rounded > 0 ? `+${rounded}` : `${rounded}`
  }
  const text = rounded.toFixed(1)
  return rounded > 0 ? `+${text}` : text
}

export function buildPlanetProductionBreakdown({
  planet,
  planets,
  mods = getTechModifiers([]),
  titheRate = DEFAULT_TITHE_RATE,
  imperialEdict = DEFAULT_IMPERIAL_EDICT,
  stockpile,
}: BuildPlanetProductionBreakdownParams): PlanetProductionBreakdown | null {
  if (planet.owner !== 'player') return null

  const foundryInputRatio = computeFoundryInputRatio(
    planets,
    mods,
    titheRate,
    imperialEdict,
    stockpile
  )
  const titheCreditMult = titheCreditMultiplier(titheRate)
  const typeInfo = PLANET_TYPE_INFO[planet.type]
  const designation: ProductionRates = {
    minerals: designationResourceMult(planet, 'minerals'),
    energy: designationResourceMult(planet, 'energy'),
    food: designationResourceMult(planet, 'food'),
    credits: designationResourceMult(planet, 'credits'),
    alloys: designationResourceMult(planet, 'alloys'),
  }
  const greatWork = greatWorkProductionMults(planet)
  const typeBonuses: ProductionRates = {
    minerals: typeInfo.mineralBonus,
    energy: typeInfo.energyBonus,
    food: typeInfo.foodBonus,
    credits: typeInfo.creditBonus,
    alloys: 1,
  }

  const lines: PlanetProductionBreakdownLine[] = []
  const rawBuilding = emptyProductionRates()

  for (const building of planet.buildings) {
    const info = BUILDING_INFO[building.type]
    if (!info.produces) continue
    const values = emptyProductionRates()
    for (const [key, value] of Object.entries(info.produces)) {
      const resource = key as keyof ProductionRates
      let amount = value * building.level
      if (info.inputLimited) amount *= foundryInputRatio
      values[resource] = amount
      rawBuilding[resource] += amount
    }
    lines.push({
      kind: 'building',
      label: `${info.name} (tier ${building.level})`,
      values,
    })
  }

  const afterType = applyTypeBonus(rawBuilding, typeBonuses)
  if (!productionRatesEqual(rawBuilding, afterType)) {
    lines.push({
      kind: 'modifier',
      label: `${typeInfo.name} planet type`,
      values: subtractRates(afterType, rawBuilding),
      multiplier: undefined,
    })
  }

  const afterDesignation = multiplyRatesPerResource(afterType, designation)
  if (!productionRatesEqual(afterType, afterDesignation)) {
    lines.push({
      kind: 'modifier',
      label: 'Industrial designation',
      values: subtractRates(afterDesignation, afterType),
    })
  }

  const afterGreatWork = multiplyRatesPerResource(afterDesignation, greatWork)
  if (!productionRatesEqual(afterDesignation, afterGreatWork)) {
    lines.push({
      kind: 'modifier',
      label: 'Great work',
      values: subtractRates(afterGreatWork, afterDesignation),
    })
  }

  let baseOutput = { ...afterGreatWork }
  if (typeInfo.strategicBonus > 0) {
    const creditBase = (typeInfo.strategicBonus / 5) * designation.credits * greatWork.credits
    const strategicValues = emptyProductionRates()
    strategicValues.credits = creditBase
    lines.push({
      kind: 'strategic',
      label: 'Strategic trade routes',
      values: strategicValues,
    })
    baseOutput = { ...baseOutput, credits: baseOutput.credits + creditBase }
  }

  lines.push({
    kind: 'subtotal',
    label: 'Base output',
    values: { ...baseOutput },
  })

  const occupation = occupationProductionMult(planet)
  const contentment = contentmentProductionMult(planet)
  const retooling = designationRetoolingMult(planet)
  const combinedPlanet = occupation * contentment * retooling

  let stage = { ...baseOutput }

  if (occupation !== 1) {
    const next = multiplyRates(stage, occupation)
    lines.push({
      kind: 'modifier',
      label: 'Mandate pacification',
      values: subtractRates(next, stage),
      multiplier: occupation,
    })
    stage = next
  }

  if (contentment !== 1) {
    const next = multiplyRates(stage, contentment)
    lines.push({
      kind: 'modifier',
      label: `Populace contentment (${getContentmentLabel(resolvePlanetContentment(planet))})`,
      values: subtractRates(next, stage),
      multiplier: contentment,
    })
    stage = next
  }

  if (retooling !== 1) {
    const next = multiplyRates(stage, retooling)
    lines.push({
      kind: 'modifier',
      label: 'Designation retooling',
      values: subtractRates(next, stage),
      multiplier: retooling,
    })
    stage = next
  }

  const preEmpireOutput = multiplyRates(baseOutput, combinedPlanet)
  lines.push({
    kind: 'subtotal',
    label: 'Pre-imperial modifiers',
    values: preEmpireOutput,
  })

  const edictMinerals = edictEmpireResourceMult(imperialEdict, 'minerals')
  const edictEnergy = edictEmpireResourceMult(imperialEdict, 'energy')
  const edictFood = edictEmpireResourceMult(imperialEdict, 'food')
  const edictCredits = edictEmpireResourceMult(imperialEdict, 'credits')
  const edictAlloys = edictEmpireResourceMult(imperialEdict, 'alloys')

  let preEmpireStage = { ...preEmpireOutput }

  if (mods.mineralMult !== 1) {
    const next = {
      ...preEmpireStage,
      minerals: preEmpireStage.minerals * mods.mineralMult,
    }
    lines.push({
      kind: 'modifier',
      label: `Imperial research (minerals ${formatMult(mods.mineralMult)})`,
      values: subtractRates(next, preEmpireStage),
      multiplier: mods.mineralMult,
    })
    preEmpireStage = next
  }
  if (mods.energyMult !== 1) {
    const next = {
      ...preEmpireStage,
      energy: preEmpireStage.energy * mods.energyMult,
    }
    lines.push({
      kind: 'modifier',
      label: `Imperial research (energy ${formatMult(mods.energyMult)})`,
      values: subtractRates(next, preEmpireStage),
      multiplier: mods.energyMult,
    })
    preEmpireStage = next
  }
  if (mods.foodMult !== 1) {
    const next = {
      ...preEmpireStage,
      food: preEmpireStage.food * mods.foodMult,
    }
    lines.push({
      kind: 'modifier',
      label: `Imperial research (food ${formatMult(mods.foodMult)})`,
      values: subtractRates(next, preEmpireStage),
      multiplier: mods.foodMult,
    })
    preEmpireStage = next
  }
  if (mods.creditMult !== 1) {
    const next = {
      ...preEmpireStage,
      credits: preEmpireStage.credits * mods.creditMult,
    }
    lines.push({
      kind: 'modifier',
      label: `Imperial research (credits ${formatMult(mods.creditMult)})`,
      values: subtractRates(next, preEmpireStage),
      multiplier: mods.creditMult,
    })
    preEmpireStage = next
  }

  if (titheCreditMult !== 1) {
    const next = {
      ...preEmpireStage,
      credits: preEmpireStage.credits * titheCreditMult,
    }
    lines.push({
      kind: 'modifier',
      label: `Imperial tithe (credits ${formatMult(titheCreditMult)})`,
      values: subtractRates(next, preEmpireStage),
      multiplier: titheCreditMult,
    })
    preEmpireStage = next
  }

  const edictMults: ProductionRates = {
    minerals: edictMinerals,
    energy: edictEnergy,
    food: edictFood,
    credits: edictCredits,
    alloys: edictAlloys,
  }
  const afterEdict = multiplyRatesPerResource(preEmpireStage, edictMults)
  if (!productionRatesEqual(preEmpireStage, afterEdict)) {
    lines.push({
      kind: 'modifier',
      label: 'Imperial edict',
      values: subtractRates(afterEdict, preEmpireStage),
    })
    preEmpireStage = afterEdict
  }

  const empireMults: ProductionRates = {
    minerals: empireMultForResource('minerals', mods, titheCreditMult, imperialEdict),
    energy: empireMultForResource('energy', mods, titheCreditMult, imperialEdict),
    food: empireMultForResource('food', mods, titheCreditMult, imperialEdict),
    credits: empireMultForResource('credits', mods, titheCreditMult, imperialEdict),
    alloys: empireMultForResource('alloys', mods, titheCreditMult, imperialEdict),
  }

  const finalOutput = multiplyRatesPerResource(preEmpireOutput, empireMults)
  lines.push({
    kind: 'subtotal',
    label: 'Gross output',
    values: finalOutput,
  })

  const consumption = computePlanetConsumption(planet, foundryInputRatio)
  const foodDemandMultiplier = 1 + (1 - typeInfo.survivability) * 1.5
  const populationFood = Math.ceil((planet.population / 1000) * foodDemandMultiplier)
  if (populationFood > 0) {
    const values = emptyProductionRates()
    values.food = populationFood
    lines.push({
      kind: 'consumption',
      label: 'Population sustenance',
      values: scaleRatesNegative(values),
    })
  }

  for (const building of planet.buildings) {
    const info = BUILDING_INFO[building.type]
    if (!info.consumes) continue
    const scale = info.inputLimited ? foundryInputRatio : 1
    const values = emptyProductionRates()
    for (const [key, value] of Object.entries(info.consumes)) {
      const resource = key as keyof ProductionRates
      values[resource] += value * building.level * scale
    }
    const hasUse = LEDGER_RESOURCES.some((resource) => values[resource] > 0)
    if (!hasUse) continue
    lines.push({
      kind: 'consumption',
      label: `${info.name} upkeep`,
      values: scaleRatesNegative(values),
    })
  }

  const garrisonCredits = garrisonUpkeepCredits(planet)
  if (garrisonCredits > 0) {
    lines.push({
      kind: 'consumption',
      label: 'Garrison upkeep',
      values: { ...emptyProductionRates(), credits: -garrisonCredits },
    })
  }

  const gridCredits = defenseGridUpkeepCredits(planet)
  if (gridCredits > 0) {
    lines.push({
      kind: 'consumption',
      label: 'Defense grid upkeep',
      values: { ...emptyProductionRates(), credits: -gridCredits },
    })
  }

  lines.push({
    kind: 'subtotal',
    label: 'Total upkeep',
    values: scaleRatesNegative(consumption),
  })

  const net = subtractRates(finalOutput, consumption)
  lines.push({
    kind: 'net',
    label: 'Net per cycle',
    values: net,
  })

  return {
    planetId: planet.id,
    lines,
    grossOutput: finalOutput,
    consumption,
    net,
  }
}

/** Compares breakdown net totals to an economy ledger row for the same planet. */
export function breakdownMatchesLedgerRow(
  breakdown: PlanetProductionBreakdown,
  row: EconomyLedgerPlanetRow
): boolean {
  return (
    productionRatesEqual(breakdown.net, row.net) &&
    productionRatesEqual(breakdown.grossOutput, row.finalOutput) &&
    productionRatesEqual(breakdown.consumption, row.consumption)
  )
}