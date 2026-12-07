import {
  buildContentmentEnemyContext,
  CONTENTMENT_LOW_THRESHOLD,
  CONTENTMENT_RIOTS_THRESHOLD,
  resolvePlanetContentment,
  type ContentmentTickContext,
} from './contentment'
import { DEFAULT_IMPERIAL_EDICT, type ImperialEdict } from './edicts'
import {
  buildEconomyLedger,
  emptyProductionRates,
  LEDGER_RESOURCES,
  type EconomyLedger,
} from './economyLedger'
import {
  buildPlanetContentmentBreakdown,
  type ContentmentBreakdownTrend,
} from './planetContentmentBreakdown'
import { buildPlanetProductionBreakdown } from './planetProductionBreakdown'
import { getPlanetDisplayName } from './names'
import { getTechModifiers, type TechModifiers } from './research'
import { FOUNDING_SYSTEM_ID, countEnemiesInSystem } from './starSystems'
import { DEFAULT_TITHE_RATE, type TitheRate } from './tithe'
import { resolveWarWeariness } from './warWeariness'
import type { Planet, ProductionRates, Resources, StarSystem } from './types'
import type { TreasuryActiveLoan } from './treasuryLoans'

const NEAR_THRESHOLD_MARGIN = 5

export type WorldsRosterFlag =
  | 'contested'
  | 'occupation'
  | 'near-unrest'
  | 'near-riots'
  | 'war-weariness'

export interface WorldsRosterRow {
  planetId: string
  name: string
  starSystemName: string
  starSystemId: string
  designation: string
  population: number
  contentment: number
  contentmentTrend: ContentmentBreakdownTrend
  net: ProductionRates
  flags: WorldsRosterFlag[]
}

export type WorldsRosterSortKey =
  | 'name'
  | 'starSystem'
  | 'designation'
  | 'population'
  | 'contentment'
  | 'minerals'
  | 'energy'
  | 'food'
  | 'credits'
  | 'alloys'

export type WorldsRosterSortDirection = 'asc' | 'desc'

export interface WorldsRosterTotals {
  net: ProductionRates
}

export interface BuildWorldsRosterParams {
  planets: Planet[]
  starSystems: StarSystem[]
  mods?: TechModifiers
  titheRate?: TitheRate
  imperialEdict?: ImperialEdict
  stockpile?: Resources
  treasuryLoan?: TreasuryActiveLoan | null
  warWeariness?: number
  treasuryDefaultContentmentCycles?: number
}

export interface WorldsRosterResult {
  rows: WorldsRosterRow[]
  totals: WorldsRosterTotals
  ledger: EconomyLedger
}

function systemNameFor(
  systemId: string,
  starSystems: StarSystem[]
): string {
  const system = starSystems.find((entry) => entry.id === systemId)
  return system?.name ?? systemId
}

function buildContentmentContext(
  ledger: EconomyLedger,
  params: BuildWorldsRosterParams
): ContentmentTickContext {
  const enemyCtx = buildContentmentEnemyContext(params.planets)
  return {
    planets: params.planets,
    empireNetFood: ledger.cycle.net.food,
    empireNetCredits: ledger.cycle.net.credits,
    mods: params.mods ?? getTechModifiers([]),
    titheRate: params.titheRate ?? DEFAULT_TITHE_RATE,
    imperialEdict: params.imperialEdict ?? DEFAULT_IMPERIAL_EDICT,
    treasuryDefaultContentmentCycles: params.treasuryDefaultContentmentCycles,
    warWeariness: params.warWeariness,
    ...enemyCtx,
  }
}

export function buildWorldsRosterFlags(
  planet: Planet,
  planets: Planet[],
  wearinessValue: number
): WorldsRosterFlag[] {
  const flags: WorldsRosterFlag[] = []
  const systemId = planet.systemId ?? FOUNDING_SYSTEM_ID
  if (countEnemiesInSystem(planets, systemId) > 0) {
    flags.push('contested')
  }
  if ((planet.occupationUnrest ?? 0) > 0) {
    flags.push('occupation')
  }

  const contentment = resolvePlanetContentment(planet)
  if (contentment < CONTENTMENT_RIOTS_THRESHOLD) {
    // Active riots — no separate near flag.
  } else if (contentment < CONTENTMENT_RIOTS_THRESHOLD + NEAR_THRESHOLD_MARGIN) {
    flags.push('near-riots')
  }
  if (contentment < CONTENTMENT_LOW_THRESHOLD && contentment >= CONTENTMENT_RIOTS_THRESHOLD) {
    // Active unrest.
  } else if (
    contentment >= CONTENTMENT_LOW_THRESHOLD &&
    contentment < CONTENTMENT_LOW_THRESHOLD + NEAR_THRESHOLD_MARGIN
  ) {
    flags.push('near-unrest')
  }

  if (wearinessValue > 0) {
    flags.push('war-weariness')
  }

  return flags
}

export function buildWorldsRoster(params: BuildWorldsRosterParams): WorldsRosterResult {
  const mods = params.mods ?? getTechModifiers([])
  const titheRate = params.titheRate ?? DEFAULT_TITHE_RATE
  const imperialEdict = params.imperialEdict ?? DEFAULT_IMPERIAL_EDICT
  const ledger = buildEconomyLedger(
    params.planets,
    mods,
    titheRate,
    imperialEdict,
    params.stockpile,
    params.treasuryLoan ?? null,
    {
      warWeariness: params.warWeariness,
      treasuryDefaultContentmentCycles: params.treasuryDefaultContentmentCycles,
    }
  )
  const contentmentCtx = buildContentmentContext(ledger, params)
  const wearinessValue = resolveWarWeariness({ warWeariness: params.warWeariness })

  const rows: WorldsRosterRow[] = []
  for (const planet of params.planets) {
    if (planet.owner !== 'player') continue

    const ledgerRow = ledger.rows.find((row) => row.planetId === planet.id)
    const production = buildPlanetProductionBreakdown({
      planet,
      planets: params.planets,
      mods,
      titheRate,
      imperialEdict,
      stockpile: params.stockpile,
    })
    const contentment = buildPlanetContentmentBreakdown({ planet, ctx: contentmentCtx })
    const systemId = planet.systemId ?? FOUNDING_SYSTEM_ID

    rows.push({
      planetId: planet.id,
      name: getPlanetDisplayName(planet.id, planet.name),
      starSystemName: systemNameFor(systemId, params.starSystems),
      starSystemId: systemId,
      designation: ledgerRow?.designationLabel ?? '—',
      population: planet.population,
      contentment: contentment?.current ?? ledgerRow?.contentmentValue ?? 0,
      contentmentTrend: contentment?.trend ?? 'steady',
      net: production?.net ?? ledgerRow?.net ?? emptyProductionRates(),
      flags: buildWorldsRosterFlags(planet, params.planets, wearinessValue),
    })
  }

  const totals: WorldsRosterTotals = { net: sumWorldsRosterNet(rows) }

  return { rows, totals, ledger }
}

export function sumWorldsRosterNet(rows: WorldsRosterRow[]): ProductionRates {
  const sum = emptyProductionRates()
  for (const row of rows) {
    for (const resource of LEDGER_RESOURCES) {
      sum[resource] += row.net[resource]
    }
  }
  return sum
}

function sumLedgerRowNets(ledger: EconomyLedger): ProductionRates {
  const sum = emptyProductionRates()
  for (const row of ledger.rows) {
    for (const resource of LEDGER_RESOURCES) {
      sum[resource] += row.net[resource]
    }
  }
  return sum
}

/** Row net sums should match the sum of imperial ledger per-planet rows. */
export function rosterTotalsMatchLedger(
  rows: WorldsRosterRow[],
  ledger: EconomyLedger,
  tolerance = 1e-6
): boolean {
  const summed = sumWorldsRosterNet(rows)
  const ledgerRowSum = sumLedgerRowNets(ledger)
  return LEDGER_RESOURCES.every(
    (resource) => Math.abs(summed[resource] - ledgerRowSum[resource]) <= tolerance
  )
}

function sortValue(row: WorldsRosterRow, key: WorldsRosterSortKey): string | number {
  switch (key) {
    case 'name':
      return row.name.toLocaleLowerCase()
    case 'starSystem':
      return row.starSystemName.toLocaleLowerCase()
    case 'designation':
      return row.designation.toLocaleLowerCase()
    case 'population':
      return row.population
    case 'contentment':
      return row.contentment
    case 'minerals':
    case 'energy':
    case 'food':
    case 'credits':
    case 'alloys':
      return row.net[key]
    default:
      return row.name
  }
}

/** Stable sort: ties keep input order via planetId. */
export function sortWorldsRosterRows(
  rows: WorldsRosterRow[],
  sortKey: WorldsRosterSortKey,
  direction: WorldsRosterSortDirection
): WorldsRosterRow[] {
  const indexed = rows.map((row, index) => ({ row, index }))
  indexed.sort((a, b) => {
    const av = sortValue(a.row, sortKey)
    const bv = sortValue(b.row, sortKey)
    let cmp = 0
    if (typeof av === 'number' && typeof bv === 'number') {
      cmp = av - bv
    } else {
      cmp = String(av).localeCompare(String(bv))
    }
    if (cmp === 0) cmp = a.index - b.index
    if (cmp === 0) cmp = a.row.planetId.localeCompare(b.row.planetId)
    return direction === 'asc' ? cmp : -cmp
  })
  return indexed.map((entry) => entry.row)
}

export function filterWorldsRosterRows(rows: WorldsRosterRow[], query: string): WorldsRosterRow[] {
  const normalized = query.trim().toLocaleLowerCase()
  if (!normalized) return rows
  return rows.filter(
    (row) =>
      row.name.toLocaleLowerCase().includes(normalized) ||
      row.starSystemName.toLocaleLowerCase().includes(normalized)
  )
}