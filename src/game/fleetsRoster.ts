import { getFleetBattleDoctrineInfo, type FleetBattleDoctrine } from './doctrine'
import { getTotalShips } from './engine'
import { getFleetSummary } from './fleetSummary'
import { LORE } from './lore'
import { getPlanetDisplayName } from './names'
import { getTechModifiers, type TechModifiers } from './research'
import { FOUNDING_SYSTEM_ID } from './starSystems'
import {
  computeShipyardQueueEtas,
  hasShipyardOrders,
  type ShipyardBuildState,
} from './shipyardQueue'
import { getFleetVeterancyRankInfo } from './veterancy'
import type { Fleet, Planet, StarSystem } from './types'

export const IMPERIAL_ARMADA_FLEET_ID = 'imperial-armada'

export type FleetsRosterStatusKind = 'idle' | 'moving' | 'in-battle' | 'in-build-queue'

export interface FleetsRosterStatus {
  kind: FleetsRosterStatusKind
  /** Human-readable status for tables and screen readers. */
  label: string
  destinationPlanetName?: string
  etaCycles?: number | null
}

export interface FleetsRosterRow {
  fleetId: string
  name: string
  locationPlanetId: string
  locationPlanetName: string
  starSystemName: string
  starSystemId: string
  totalShips: number
  compositionSummary: string
  totalStrength: number
  veterancyRankName: string
  veterancyXp: number
  doctrineName: string
  status: FleetsRosterStatus
}

export type FleetsRosterSortKey =
  | 'name'
  | 'location'
  | 'starSystem'
  | 'ships'
  | 'strength'
  | 'veterancy'
  | 'doctrine'
  | 'status'

export type FleetsRosterSortDirection = 'asc' | 'desc'

export interface FleetsRosterTotals {
  fleetCount: number
  totalShips: number
  totalStrength: number
}

export interface FleetsRosterCombatContext {
  assaultPlanetId: string
  assaultPlanetName: string
}

export interface BuildFleetsRosterParams {
  fleet: Fleet
  planets: Planet[]
  starSystems: StarSystem[]
  mods?: TechModifiers
  fleetBattleDoctrine: FleetBattleDoctrine
  fleetBattleXp: number
  shipyardBuild: ShipyardBuildState
  selectedPlanetId: string
  combat?: FleetsRosterCombatContext | null
}

export interface FleetsRosterResult {
  rows: FleetsRosterRow[]
  totals: FleetsRosterTotals
}

function systemNameFor(systemId: string, starSystems: StarSystem[]): string {
  const system = starSystems.find((entry) => entry.id === systemId)
  return system?.name ?? systemId
}

function resolveLocationPlanet(
  params: BuildFleetsRosterParams
): { planetId: string; planetName: string; starSystemId: string } {
  const assaultId = params.combat?.assaultPlanetId
  if (assaultId) {
    const assault = params.planets.find((planet) => planet.id === assaultId)
    if (assault) {
      const systemId = assault.systemId ?? FOUNDING_SYSTEM_ID
      return {
        planetId: assault.id,
        planetName: getPlanetDisplayName(assault.id, assault.name),
        starSystemId: systemId,
      }
    }
  }

  const selected =
    params.planets.find((planet) => planet.id === params.selectedPlanetId) ??
    params.planets.find((planet) => planet.owner === 'player')
  const fallback = selected ?? params.planets[0]
  const planetId = fallback?.id ?? params.selectedPlanetId
  const planetName = fallback
    ? getPlanetDisplayName(fallback.id, fallback.name)
    : LORE.homePlanetName
  const starSystemId = fallback?.systemId ?? FOUNDING_SYSTEM_ID
  return { planetId, planetName, starSystemId }
}

export function resolveFleetsRosterStatus(
  totalShips: number,
  shipyardBuild: ShipyardBuildState,
  combat: FleetsRosterCombatContext | null | undefined
): FleetsRosterStatus {
  if (combat) {
    return {
      kind: 'in-battle',
      label: `In battle above ${combat.assaultPlanetName}`,
      destinationPlanetName: combat.assaultPlanetName,
    }
  }

  if (totalShips === 0 && hasShipyardOrders(shipyardBuild)) {
    const { currentEta } = computeShipyardQueueEtas(shipyardBuild)
    const eta = currentEta
    const etaText =
      eta == null ? 'Awaiting keel' : eta === 1 ? '1 mandate cycle' : `${eta} mandate cycles`
    return {
      kind: 'in-build-queue',
      label: `In build queue (${etaText})`,
      etaCycles: eta,
    }
  }

  return {
    kind: 'idle',
    label: 'Idle',
  }
}

export function formatFleetsRosterStatusForSort(status: FleetsRosterStatus): string {
  return `${status.kind}:${status.label.toLocaleLowerCase()}`
}

export function buildFleetsRoster(params: BuildFleetsRosterParams): FleetsRosterResult {
  const mods = params.mods ?? getTechModifiers([])
  const totalShips = getTotalShips(params.fleet)
  const assembling = totalShips === 0 && hasShipyardOrders(params.shipyardBuild)

  if (totalShips === 0 && !assembling) {
    return {
      rows: [],
      totals: { fleetCount: 0, totalShips: 0, totalStrength: 0 },
    }
  }

  const summary = getFleetSummary(params.fleet, mods)
  const doctrine = getFleetBattleDoctrineInfo(params.fleetBattleDoctrine)
  const veterancy = getFleetVeterancyRankInfo(params.fleetBattleXp)
  const location = resolveLocationPlanet(params)
  const status = resolveFleetsRosterStatus(totalShips, params.shipyardBuild, params.combat ?? null)

  const row: FleetsRosterRow = {
    fleetId: IMPERIAL_ARMADA_FLEET_ID,
    name: LORE.fleetTitle.replace(/ Command$/, ''),
    locationPlanetId: location.planetId,
    locationPlanetName: location.planetName,
    starSystemName: systemNameFor(location.starSystemId, params.starSystems),
    starSystemId: location.starSystemId,
    totalShips: summary.totalShips,
    compositionSummary: summary.breakdownText || '—',
    totalStrength: summary.totalPower,
    veterancyRankName: veterancy.name,
    veterancyXp: params.fleetBattleXp,
    doctrineName: doctrine.name,
    status,
  }

  const totals: FleetsRosterTotals = {
    fleetCount: 1,
    totalShips: row.totalShips,
    totalStrength: row.totalStrength,
  }

  return { rows: [row], totals }
}

export function sumFleetsRosterTotals(rows: FleetsRosterRow[]): FleetsRosterTotals {
  let totalShips = 0
  let totalStrength = 0
  for (const row of rows) {
    totalShips += row.totalShips
    totalStrength += row.totalStrength
  }
  return {
    fleetCount: rows.length,
    totalShips,
    totalStrength,
  }
}

function sortValue(row: FleetsRosterRow, key: FleetsRosterSortKey): string | number {
  switch (key) {
    case 'name':
      return row.name.toLocaleLowerCase()
    case 'location':
      return row.locationPlanetName.toLocaleLowerCase()
    case 'starSystem':
      return row.starSystemName.toLocaleLowerCase()
    case 'ships':
      return row.totalShips
    case 'strength':
      return row.totalStrength
    case 'veterancy':
      return row.veterancyXp
    case 'doctrine':
      return row.doctrineName.toLocaleLowerCase()
    case 'status':
      return formatFleetsRosterStatusForSort(row.status)
    default:
      return row.name.toLocaleLowerCase()
  }
}

/** Stable sort: ties keep input order via fleetId. */
export function sortFleetsRosterRows(
  rows: FleetsRosterRow[],
  sortKey: FleetsRosterSortKey,
  direction: FleetsRosterSortDirection
): FleetsRosterRow[] {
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
    if (cmp === 0) cmp = a.row.fleetId.localeCompare(b.row.fleetId)
    return direction === 'asc' ? cmp : -cmp
  })
  return indexed.map((entry) => entry.row)
}