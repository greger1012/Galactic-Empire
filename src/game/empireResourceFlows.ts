import { BUILDING_INFO } from './constants'
import {
  buildEconomyLedger,
  LEDGER_RESOURCES,
  emptyProductionRates,
  type EconomyLedgerContentmentOptions,
} from './economyLedger'
import { calculateResourceCycleDeltas, type ResourceCycleBreakdown } from './engine'
import {
  DEFAULT_IMPERIAL_EDICT,
  type ImperialEdict,
} from './edicts'
import {
  buildPlanetProductionBreakdown,
  type BuildPlanetProductionBreakdownParams,
} from './planetProductionBreakdown'
import { getTechModifiers, type TechModifiers } from './research'
import { DEFAULT_TITHE_RATE, type TitheRate } from './tithe'
import type { TreasuryActiveLoan } from './treasuryLoans'
import type { Planet, ProductionRates, Resources } from './types'

export type ResourceFlowSide = 'inflow' | 'outflow'

export type ResourceFlowCategoryId =
  | 'throne-world-buildings'
  | 'strategic-trade'
  | 'designation-great-work'
  | 'world-conditions'
  | 'imperial-research'
  | 'imperial-tithe'
  | 'imperial-edict'
  | 'population-sustenance'
  | 'foundry-inputs'
  | 'building-upkeep'
  | 'garrison-upkeep'
  | 'defense-grid-upkeep'
  | 'loan-repayment'

export const RESOURCE_FLOW_CATEGORY_LABELS: Record<ResourceFlowCategoryId, string> = {
  'throne-world-buildings': 'Throne world industry',
  'strategic-trade': 'Strategic trade routes',
  'designation-great-work': 'Designations & great works',
  'world-conditions': 'Pacification & retooling',
  'imperial-research': 'Imperial research',
  'imperial-tithe': 'Imperial tithe',
  'imperial-edict': 'Imperial edict',
  'population-sustenance': 'Population sustenance',
  'foundry-inputs': 'Alloy foundry inputs',
  'building-upkeep': 'Building upkeep',
  'garrison-upkeep': 'Garrison upkeep',
  'defense-grid-upkeep': 'Defense grid upkeep',
  'loan-repayment': 'Treasury loan repayment',
}

export interface ResourceFlowCategoryAmount {
  id: ResourceFlowCategoryId
  label: string
  amount: number
  share: number
}

export interface ResourceFlowWorldContribution {
  planetId: string
  planetName: string
  amount: number
  share: number
}

export interface ResourceFlowSnapshot {
  resource: (typeof LEDGER_RESOURCES)[number]
  inflows: ResourceFlowCategoryAmount[]
  outflows: ResourceFlowCategoryAmount[]
  totalInflow: number
  totalOutflow: number
  net: number
  topWorlds: ResourceFlowWorldContribution[]
  inDeficit: boolean
  biggestSink: ResourceFlowCategoryAmount | null
}

export interface BuildEmpireResourceFlowsParams {
  planets: Planet[]
  mods?: TechModifiers
  titheRate?: TitheRate
  imperialEdict?: ImperialEdict
  stockpile?: Resources
  treasuryLoan?: TreasuryActiveLoan | null
  contentmentOptions?: EconomyLedgerContentmentOptions
}

export interface EmpireResourceFlows {
  byResource: Record<(typeof LEDGER_RESOURCES)[number], ResourceFlowSnapshot>
  cycle: ResourceCycleBreakdown
}

const FOUNDRY_UPKEEP_LABEL = `${BUILDING_INFO.alloyFoundry.name} upkeep`

function categorizeInflowModifier(label: string): ResourceFlowCategoryId {
  if (label.includes('planet type')) return 'designation-great-work'
  if (label === 'Industrial designation' || label === 'Great work') return 'designation-great-work'
  if (
    label.startsWith('Mandate pacification') ||
    label.startsWith('Populace contentment') ||
    label === 'Designation retooling'
  ) {
    return 'world-conditions'
  }
  if (label.startsWith('Imperial research')) return 'imperial-research'
  if (label.startsWith('Imperial tithe')) return 'imperial-tithe'
  if (label === 'Imperial edict') return 'imperial-edict'
  return 'world-conditions'
}

function categorizeOutflow(label: string): ResourceFlowCategoryId {
  if (label === 'Population sustenance') return 'population-sustenance'
  if (label === FOUNDRY_UPKEEP_LABEL) return 'foundry-inputs'
  if (label === 'Garrison upkeep') return 'garrison-upkeep'
  if (label === 'Defense grid upkeep') return 'defense-grid-upkeep'
  if (label.endsWith('upkeep')) return 'building-upkeep'
  return 'building-upkeep'
}

function addCategoryAmount(
  buckets: Partial<Record<ResourceFlowCategoryId, number>>,
  id: ResourceFlowCategoryId,
  amount: number
): void {
  if (!Number.isFinite(amount) || Math.abs(amount) < 1e-12) return
  buckets[id] = (buckets[id] ?? 0) + amount
}

function finalizeCategories(
  buckets: Partial<Record<ResourceFlowCategoryId, number>>,
  side: ResourceFlowSide
): ResourceFlowCategoryAmount[] {
  const entries = Object.entries(buckets) as [ResourceFlowCategoryId, number][]
  const total = entries.reduce((sum, [, amount]) => sum + amount, 0)
  const list = entries
    .map(([id, amount]) => {
      const displayAmount = side === 'outflow' ? Math.abs(amount) : amount
      const shareBase = side === 'outflow' ? total : total
      return {
        id,
        label: RESOURCE_FLOW_CATEGORY_LABELS[id],
        amount: displayAmount,
        share: shareBase > 1e-12 ? displayAmount / shareBase : 0,
      }
    })
    .filter((row) => Math.abs(row.amount) > 1e-9)
    .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
  return list
}

function buildTopWorlds(
  worldAmounts: Map<string, { planetName: string; amount: number }>,
  totalInflow: number,
  limit = 3
): ResourceFlowWorldContribution[] {
  const ranked = [...worldAmounts.entries()]
    .map(([planetId, { planetName, amount }]) => ({ planetId, planetName, amount }))
    .filter((row) => Math.abs(row.amount) > 1e-9)
    .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
    .slice(0, limit)
  return ranked.map((row) => ({
    planetId: row.planetId,
    planetName: row.planetName,
    amount: row.amount,
    share: totalInflow > 1e-12 ? row.amount / totalInflow : 0,
  }))
}

export function buildEmpireResourceFlows({
  planets,
  mods = getTechModifiers([]),
  titheRate = DEFAULT_TITHE_RATE,
  imperialEdict = DEFAULT_IMPERIAL_EDICT,
  stockpile,
  treasuryLoan = null,
  contentmentOptions,
}: BuildEmpireResourceFlowsParams): EmpireResourceFlows {
  const ledger = buildEconomyLedger(
    planets,
    mods,
    titheRate,
    imperialEdict,
    stockpile,
    treasuryLoan,
    contentmentOptions
  )
  const cycle = calculateResourceCycleDeltas(
    planets,
    mods,
    titheRate,
    imperialEdict,
    stockpile,
    treasuryLoan
  )

  const inflowBuckets: Record<
    (typeof LEDGER_RESOURCES)[number],
    Partial<Record<ResourceFlowCategoryId, number>>
  > = {
    minerals: {},
    energy: {},
    food: {},
    credits: {},
    alloys: {},
  }
  const outflowBuckets: Record<
    (typeof LEDGER_RESOURCES)[number],
    Partial<Record<ResourceFlowCategoryId, number>>
  > = {
    minerals: {},
    energy: {},
    food: {},
    credits: {},
    alloys: {},
  }
  const worldInflows: Record<
    (typeof LEDGER_RESOURCES)[number],
    Map<string, { planetName: string; amount: number }>
  > = {
    minerals: new Map(),
    energy: new Map(),
    food: new Map(),
    credits: new Map(),
    alloys: new Map(),
  }

  const breakdownParams: Omit<BuildPlanetProductionBreakdownParams, 'planet'> = {
    planets,
    mods,
    titheRate,
    imperialEdict,
    stockpile,
  }

  for (const planet of planets) {
    if (planet.owner !== 'player') continue
    const breakdown = buildPlanetProductionBreakdown({ ...breakdownParams, planet })
    if (!breakdown) continue
    const row = ledger.rows.find((candidate) => candidate.planetId === planet.id)

    for (const resource of LEDGER_RESOURCES) {
      const worldAmount = row?.finalOutput[resource] ?? breakdown.grossOutput[resource]
      if (worldAmount > 1e-9) {
        const existing = worldInflows[resource].get(planet.id)
        worldInflows[resource].set(planet.id, {
          planetName: row?.planetName ?? planet.name,
          amount: (existing?.amount ?? 0) + worldAmount,
        })
      }
    }

    for (const line of breakdown.lines) {
      if (line.kind === 'building') {
        for (const resource of LEDGER_RESOURCES) {
          addCategoryAmount(inflowBuckets[resource], 'throne-world-buildings', line.values[resource])
        }
        continue
      }
      if (line.kind === 'strategic') {
        for (const resource of LEDGER_RESOURCES) {
          addCategoryAmount(inflowBuckets[resource], 'strategic-trade', line.values[resource])
        }
        continue
      }
      if (line.kind === 'modifier') {
        const category = categorizeInflowModifier(line.label)
        for (const resource of LEDGER_RESOURCES) {
          addCategoryAmount(inflowBuckets[resource], category, line.values[resource])
        }
        continue
      }
      if (line.kind === 'consumption') {
        const category = categorizeOutflow(line.label)
        for (const resource of LEDGER_RESOURCES) {
          const spent = line.values[resource]
          if (spent >= 0) continue
          addCategoryAmount(outflowBuckets[resource], category, Math.abs(spent))
        }
      }
    }
  }

  for (const overhead of ledger.empireOverheads) {
    for (const resource of LEDGER_RESOURCES) {
      const spent = overhead.consumption[resource]
      if (spent > 1e-9) {
        addCategoryAmount(outflowBuckets[resource], 'loan-repayment', spent)
      }
    }
  }

  const byResource = {} as EmpireResourceFlows['byResource']

  for (const resource of LEDGER_RESOURCES) {
    const totalInflow = cycle.production[resource]
    const totalOutflow = cycle.consumption[resource]
    const net = cycle.net[resource]
    const inflows = finalizeCategories(inflowBuckets[resource], 'inflow')
    const outflows = finalizeCategories(outflowBuckets[resource], 'outflow')
    const biggestSink = outflows.length > 0 ? outflows[0]! : null

    byResource[resource] = {
      resource,
      inflows,
      outflows,
      totalInflow,
      totalOutflow,
      net,
      topWorlds: buildTopWorlds(worldInflows[resource], totalInflow),
      inDeficit: net < -1e-9,
      biggestSink,
    }
  }

  return { byResource, cycle: { ...cycle } }
}

/** Sum of categorized inflows minus outflows for one resource (should match cycle net). */
export function resourceFlowCategoryNet(snapshot: ResourceFlowSnapshot): number {
  const inflowSum = snapshot.inflows.reduce((sum, row) => sum + row.amount, 0)
  const outflowSum = snapshot.outflows.reduce((sum, row) => sum + row.amount, 0)
  return inflowSum - outflowSum
}

export function emptyResourceFlowTotals(): ProductionRates {
  return emptyProductionRates()
}