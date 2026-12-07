import type { OrbitalDoctrine } from '../battle/orbitalEngagement'
import type { OrbitalEngagementResult } from '../battle/orbitalEngagement'
import { ENEMY_FACTIONS } from './constants'
import type { FleetBattleDoctrine } from './doctrine'
import {
  FLEET_VETERANCY_RANKS,
  getFleetVeterancyRank,
  type FleetVeterancyRankId,
} from './veterancy'
import type { Fleet, ShipType } from './types'

export const BATTLE_REPORTS_MAX = 20
/** Lighter Monte Carlo budget when persisting a report (isolated seeded RNG). */
export const BATTLE_REPORT_FORECAST_SAMPLES = 8

export const SHIP_CLASS_ORDER: ShipType[] = [
  'scout',
  'frigate',
  'destroyer',
  'carrier',
  'battleship',
]

export type BattleReportKind = 'mandateAssault' | 'borderRaid'

export type BattleReportOutcome =
  | 'victory'
  | 'defeat'
  | 'withdrawal'
  | 'orbitalAbort'
  | 'orbitalAnnihilation'
  | 'repelled'
  | 'breached'

export interface ShipClassCounts {
  scout: number
  frigate: number
  destroyer: number
  carrier: number
  battleship: number
}

export interface BattleForecastSnapshot {
  successChance: number
  expectedLosses: ShipClassCounts
}

export interface BattleReport {
  id: string
  cycle: number
  kind: BattleReportKind
  locationPlanetId: string
  locationName: string
  attackerLabel: string
  defenderLabel: string
  outcome: BattleReportOutcome
  playerFleetBefore: ShipClassCounts
  playerFleetAfter: ShipClassCounts
  defenderLegionsBefore?: number
  defenderLegionsAfter?: number
  fleetBattleDoctrine?: FleetBattleDoctrine
  orbitalDoctrine?: OrbitalDoctrine
  veterancyXpBefore: number
  veterancyXpAfter: number
  veterancyRankBefore: FleetVeterancyRankId
  veterancyRankAfter: FleetVeterancyRankId
  defenseGridLevel?: number
  garrisonLevel?: number
  defenseRating?: number
  conquered?: boolean
  orbitalOutcome?: OrbitalEngagementResult['outcome']
  orbitalDefenseSuppression?: number
  groundSurvivalPercent?: number
  forecast?: BattleForecastSnapshot
  forecastSuccessChance?: number
  lootSummary?: string
}

export interface AssaultBattleDraft {
  planetId: string
  planetName: string
  enemyFactionId?: string
  cycle: number
  playerFleetBefore: ShipClassCounts
  fleetBattleDoctrine: FleetBattleDoctrine
  veterancyXpBefore: number
  veterancyRankBefore: FleetVeterancyRankId
  defenseRating: number
  defenseGridLevel?: number
  garrisonLevel?: number
  forecast?: BattleForecastSnapshot
  orbitalDoctrine?: OrbitalDoctrine
  orbitalResult?: OrbitalEngagementResult
  playerFleetAfterOrbital?: ShipClassCounts
  defenderLegionsBefore?: number
}

export interface BorderRaidReportInput {
  cycle: number
  planetId: string
  planetName: string
  rivalShortName: string
  breached: boolean
  defenseGridLevel: number
  garrisonLevel: number
}

let reportIdCounter = 0

export function resetBattleReportIdCounterForTests(next = 0): void {
  reportIdCounter = next
}

function nextBattleReportId(cycle: number): string {
  reportIdCounter += 1
  return `battle-report-${cycle}-${reportIdCounter}`
}

export function fleetToShipCounts(fleet: Fleet): ShipClassCounts {
  return {
    scout: fleet.scout,
    frigate: fleet.frigate,
    destroyer: fleet.destroyer,
    carrier: fleet.carrier,
    battleship: fleet.battleship,
  }
}

export function shipClassLosses(before: ShipClassCounts, after: ShipClassCounts): ShipClassCounts {
  const losses: ShipClassCounts = {
    scout: 0,
    frigate: 0,
    destroyer: 0,
    carrier: 0,
    battleship: 0,
  }
  for (const type of SHIP_CLASS_ORDER) {
    losses[type] = Math.max(0, before[type] - after[type])
  }
  return losses
}

export function createEmptyBattleReports(): BattleReport[] {
  return []
}

export function normalizeBattleReports(value: unknown): BattleReport[] {
  if (!Array.isArray(value)) return createEmptyBattleReports()
  const reports: BattleReport[] = []
  for (const entry of value) {
    const normalized = normalizeBattleReport(entry)
    if (normalized) reports.push(normalized)
  }
  return trimBattleReports(reports)
}

function isShipClassCounts(value: unknown): value is ShipClassCounts {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  return SHIP_CLASS_ORDER.every(
    (type) => typeof record[type] === 'number' && Number.isFinite(record[type])
  )
}

function normalizeBattleReport(value: unknown): BattleReport | null {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) return null
  const r = value as Record<string, unknown>
  if (
    typeof r.id !== 'string' ||
    typeof r.cycle !== 'number' ||
    typeof r.locationPlanetId !== 'string' ||
    typeof r.locationName !== 'string' ||
    typeof r.attackerLabel !== 'string' ||
    typeof r.defenderLabel !== 'string' ||
    !isShipClassCounts(r.playerFleetBefore) ||
    !isShipClassCounts(r.playerFleetAfter)
  ) {
    return null
  }
  const kind = r.kind === 'borderRaid' || r.kind === 'mandateAssault' ? r.kind : null
  const outcome = validateOutcome(r.outcome)
  if (!kind || !outcome) return null

  const rankBefore = validateRank(r.veterancyRankBefore)
  const rankAfter = validateRank(r.veterancyRankAfter)
  if (!rankBefore || !rankAfter) return null

  if (
    typeof r.veterancyXpBefore !== 'number' ||
    typeof r.veterancyXpAfter !== 'number' ||
    !Number.isFinite(r.veterancyXpBefore) ||
    !Number.isFinite(r.veterancyXpAfter)
  ) {
    return null
  }

  return {
    id: r.id,
    cycle: Math.max(0, Math.floor(r.cycle)),
    kind,
    locationPlanetId: r.locationPlanetId,
    locationName: r.locationName,
    attackerLabel: r.attackerLabel,
    defenderLabel: r.defenderLabel,
    outcome,
    playerFleetBefore: r.playerFleetBefore,
    playerFleetAfter: r.playerFleetAfter,
    defenderLegionsBefore:
      typeof r.defenderLegionsBefore === 'number' ? r.defenderLegionsBefore : undefined,
    defenderLegionsAfter:
      typeof r.defenderLegionsAfter === 'number' ? r.defenderLegionsAfter : undefined,
    fleetBattleDoctrine:
      r.fleetBattleDoctrine === 'aggressive' ||
      r.fleetBattleDoctrine === 'balanced' ||
      r.fleetBattleDoctrine === 'defensive'
        ? r.fleetBattleDoctrine
        : undefined,
    orbitalDoctrine:
      r.orbitalDoctrine === 'lanceBarrage' ||
      r.orbitalDoctrine === 'balanced' ||
      r.orbitalDoctrine === 'voidScreens'
        ? r.orbitalDoctrine
        : undefined,
    veterancyXpBefore: Math.max(0, Math.floor(r.veterancyXpBefore)),
    veterancyXpAfter: Math.max(0, Math.floor(r.veterancyXpAfter)),
    veterancyRankBefore: rankBefore,
    veterancyRankAfter: rankAfter,
    defenseGridLevel:
      typeof r.defenseGridLevel === 'number' ? Math.max(0, Math.floor(r.defenseGridLevel)) : undefined,
    garrisonLevel:
      typeof r.garrisonLevel === 'number' ? Math.max(0, Math.floor(r.garrisonLevel)) : undefined,
    defenseRating:
      typeof r.defenseRating === 'number' ? Math.max(0, Math.floor(r.defenseRating)) : undefined,
    conquered: r.conquered === true ? true : r.conquered === false ? false : undefined,
    orbitalOutcome:
      r.orbitalOutcome === 'decisive' ||
      r.orbitalOutcome === 'contested' ||
      r.orbitalOutcome === 'costly' ||
      r.orbitalOutcome === 'repulsed'
        ? r.orbitalOutcome
        : undefined,
    orbitalDefenseSuppression:
      typeof r.orbitalDefenseSuppression === 'number' ? r.orbitalDefenseSuppression : undefined,
    groundSurvivalPercent:
      typeof r.groundSurvivalPercent === 'number' ? r.groundSurvivalPercent : undefined,
    forecast: normalizeForecast(r.forecast),
    forecastSuccessChance:
      typeof r.forecastSuccessChance === 'number' ? r.forecastSuccessChance : undefined,
    lootSummary: typeof r.lootSummary === 'string' ? r.lootSummary : undefined,
  }
}

function validateOutcome(value: unknown): BattleReportOutcome | null {
  switch (value) {
    case 'victory':
    case 'defeat':
    case 'withdrawal':
    case 'orbitalAbort':
    case 'orbitalAnnihilation':
    case 'repelled':
    case 'breached':
      return value
    default:
      return null
  }
}

function validateRank(value: unknown): FleetVeterancyRankId | null {
  if (typeof value !== 'string') return null
  return FLEET_VETERANCY_RANKS.some((rank) => rank.id === value) ? (value as FleetVeterancyRankId) : null
}

function normalizeForecast(value: unknown): BattleForecastSnapshot | undefined {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) return undefined
  const f = value as Record<string, unknown>
  if (typeof f.successChance !== 'number' || !isShipClassCounts(f.expectedLosses)) return undefined
  return {
    successChance: f.successChance,
    expectedLosses: f.expectedLosses,
  }
}

export function validateBattleReports(value: unknown): boolean {
  if (!Array.isArray(value)) return false
  return value.every((entry) => normalizeBattleReport(entry) != null)
}

export function trimBattleReports(reports: BattleReport[]): BattleReport[] {
  if (reports.length <= BATTLE_REPORTS_MAX) return reports
  return reports.slice(0, BATTLE_REPORTS_MAX)
}

export function appendBattleReport(
  reports: BattleReport[],
  report: BattleReport
): BattleReport[] {
  return trimBattleReports([report, ...reports])
}

export function assaultForecastSeed(planetId: string, tickCount: number): number {
  let hash = tickCount >>> 0
  for (let i = 0; i < planetId.length; i += 1) {
    hash = (hash * 31 + planetId.charCodeAt(i)) >>> 0
  }
  return hash || 1
}

function factionLabel(factionId: string | undefined, fallback: string): string {
  if (!factionId) return fallback
  const faction = ENEMY_FACTIONS.find((f) => f.id === factionId)
  return faction?.name ?? fallback
}

export function buildMandateAssaultReport(params: {
  draft: AssaultBattleDraft
  playerFleetAfter: Fleet
  veterancyXpAfter: number
  outcome: BattleReportOutcome
  conquered?: boolean
  defenderLegionsAfter?: number
  groundSurvivalPercent?: number
}): BattleReport {
  const { draft } = params
  const rankAfter = getFleetVeterancyRank(params.veterancyXpAfter).id
  const fleetAfter = fleetToShipCounts(params.playerFleetAfter)
  return {
    id: nextBattleReportId(draft.cycle),
    cycle: draft.cycle,
    kind: 'mandateAssault',
    locationPlanetId: draft.planetId,
    locationName: draft.planetName,
    attackerLabel: 'Imperial void armada',
    defenderLabel: factionLabel(draft.enemyFactionId, draft.planetName),
    outcome: params.outcome,
    playerFleetBefore: draft.playerFleetBefore,
    playerFleetAfter: fleetAfter,
    defenderLegionsBefore: draft.defenderLegionsBefore,
    defenderLegionsAfter: params.defenderLegionsAfter,
    fleetBattleDoctrine: draft.fleetBattleDoctrine,
    orbitalDoctrine: draft.orbitalDoctrine,
    veterancyXpBefore: draft.veterancyXpBefore,
    veterancyXpAfter: params.veterancyXpAfter,
    veterancyRankBefore: draft.veterancyRankBefore,
    veterancyRankAfter: rankAfter,
    defenseGridLevel: draft.defenseGridLevel,
    garrisonLevel: draft.garrisonLevel,
    defenseRating: draft.defenseRating,
    conquered: params.conquered,
    orbitalOutcome: draft.orbitalResult?.outcome,
    orbitalDefenseSuppression: draft.orbitalResult?.defenseSuppression,
    groundSurvivalPercent: params.groundSurvivalPercent,
    forecast: draft.forecast,
    forecastSuccessChance: draft.forecast?.successChance,
  }
}

export function buildBorderRaidReport(input: BorderRaidReportInput): BattleReport {
  const outcome: BattleReportOutcome = input.breached ? 'breached' : 'repelled'
  const empty: ShipClassCounts = {
    scout: 0,
    frigate: 0,
    destroyer: 0,
    carrier: 0,
    battleship: 0,
  }
  return {
    id: nextBattleReportId(input.cycle),
    cycle: input.cycle,
    kind: 'borderRaid',
    locationPlanetId: input.planetId,
    locationName: input.planetName,
    attackerLabel: input.rivalShortName,
    defenderLabel: `${input.planetName} garrison & defense grid`,
    outcome,
    playerFleetBefore: { ...empty },
    playerFleetAfter: { ...empty },
    veterancyXpBefore: 0,
    veterancyXpAfter: 0,
    veterancyRankBefore: 'green',
    veterancyRankAfter: 'green',
    defenseGridLevel: input.defenseGridLevel,
    garrisonLevel: input.garrisonLevel,
    ...(input.breached
      ? { lootSummary: 'Mandate stockpiles raided; planetary unrest increased.' }
      : {}),
  }
}

export function formatBattleReportOutcome(report: BattleReport): string {
  switch (report.outcome) {
    case 'victory':
      return report.conquered ? 'Mandate secured' : 'Assault victory'
    case 'defeat':
      return 'Assault defeated'
    case 'withdrawal':
      return 'Strategic withdrawal'
    case 'orbitalAbort':
      return 'Orbital approach broken off'
    case 'orbitalAnnihilation':
      return 'Armada annihilated in orbit'
    case 'repelled':
      return 'Raid repelled'
    case 'breached':
      return 'Raid breached defenses'
    default:
      return report.outcome
  }
}