import type { BattleReport } from './battleReports'
import type { FleetBattleDoctrine } from './doctrine'
import type { LedgerHistoryState } from './ledgerHistory'
import type { ShipyardBuildState } from './shipyardQueue'
import type { ImperialEdict } from './edicts'
import type { TitheRate } from './tithe'
import type { TreasuryActiveLoan } from './treasuryLoans'
import type { MerchantGuildState } from './merchantGuild'
import type { TradePriceIndices } from './tradeExchange'

export type ResourceType = 'minerals' | 'energy' | 'food' | 'credits' | 'alloys'

export type Resources = Record<ResourceType, number>

export type BuildingType =
  | 'extractionHub'
  | 'solarArray'
  | 'hydroponics'
  | 'shipyard'
  | 'shieldGenerator'
  | 'commandCenter'
  | 'alloyFoundry'

export type ShipType = 'scout' | 'frigate' | 'destroyer' | 'carrier' | 'battleship'

export type PlanetType =
  | 'terran'
  | 'desert'
  | 'ice'
  | 'volcanic'
  | 'gasGiant'
  | 'oceanic'
  | 'jungle'
  | 'habitable'
  | 'asteroid'
  | 'barren'
  | 'toxic'
  | 'crystalline'

export type PlanetSpecialization =
  | 'balanced'
  | 'farming'
  | 'civilization'
  | 'mining'
  | 'industrial'
  | 'strategic'

export interface PlanetTypeInfo {
  name: string
  icon: string
  description: string
  specialization: PlanetSpecialization
  mineralBonus: number
  energyBonus: number
  foodBonus: number
  creditBonus: number
  survivability: number
  populationCapMultiplier: number
  strategicBonus: number
  baseDefenseBonus: number
}

export type Owner = 'player' | 'enemy'

export interface Building {
  type: BuildingType
  level: number
}

export interface Planet {
  id: string
  name: string
  type: PlanetType
  owner: Owner
  enemyFaction?: string
  population: number
  maxPopulation: number
  buildings: Building[]
  defenseRating: number
  /** Star system this world orbits (founding = Helios Corridor). */
  systemId?: string
  /** Procedural frontier worlds carry display epithets in save data. */
  epithet?: string
  procedural?: boolean
  frontierWave?: number
  /** One apex bastion per void frontier wave — extra aegis and legions. */
  isFrontierBoss?: boolean
  /** Mandate cycles before conquered worlds reach full imperial output. */
  occupationUnrest?: number
  /** Populace morale 0–100; drifts with supply, levies, overcrowding, and war. */
  contentment?: number
  /** Player industrial specialization for this throne world. */
  worldDesignation?: string
  /** Mandate cycles remaining before designation retooling finishes. */
  designationRetooling?: number
  /** Completed or in-progress planetary great work (one per world). */
  greatWorkId?: string
  /** Mandate cycles remaining while a great work is under construction. */
  greatWorkCyclesRemaining?: number
  /** Revolt pressure 0–100; builds while the populace riots, revolt at 100. */
  insurrection?: number
  /** Garrison level 0–3; dampens insurrection at a credit upkeep. */
  garrison?: number
  /** Planetary Defense Grid tier 0–3; resists border raids. */
  defenseGrid?: number
  /** Mandate cycles until another border raid may be scheduled. */
  raidCooldownCycles?: number
  /** Rival strike inbound next mandate cycle (warning phase). */
  raidIncoming?: boolean
  /** Last mandate cycle when a border raid resolved on this world. */
  lastRaidTick?: number
}

export interface StarSystem {
  id: string
  name: string
  starLabel: string
  galacticX: number
  galacticY: number
  sectorSeed: number
  frontierWave: number
  charted: boolean
  isFounding: boolean
}

export type StellarMapView = 'galaxy' | 'system'

export interface FrontierState {
  wave: number
  sectorSeed: number
}

export interface Fleet {
  scout: number
  frigate: number
  destroyer: number
  carrier: number
  battleship: number
}

export interface EnemyFaction {
  id: string
  name: string
  shortName: string
  motto: string
  description: string
  color: string
  aggression: number
}

export interface GameEvent {
  id: string
  timestamp: number
  type: 'info' | 'success' | 'warning' | 'danger'
  message: string
  /** Links chronicle entry to a stored battle report when present. */
  battleReportId?: string
}

export interface ProductionRates {
  minerals: number
  energy: number
  food: number
  credits: number
  alloys: number
}

export interface ResearchState {
  researched: string[]
  current: string | null
  progress: number
}

export interface MandateGuideState {
  dismissed: boolean
  invasionIssued: boolean
}

export interface TutorialState {
  completed: boolean
  stepIndex: number
}

export interface CombatTutorialState {
  orbitalDoctrine: boolean
  orbitalTactical: boolean
  groundAssault: boolean
}

export type VictoryKind = 'conquest' | 'mastery'

export type ChronicleMandateId =
  | 'vitaeBelt'
  | 'noosphericTriad'
  | 'heliosThrone'
  | 'voidDominance'
  | 'stellarReach'

export type FrontierChronicleMandateId =
  | 'firstHorizon'
  | 'apexHunter'
  | 'deepVoidMandate'
  | 'outerDominion'

export interface ChronicleState {
  completed: ChronicleMandateId[]
  frontierCompleted: FrontierChronicleMandateId[]
  bossesDefeated: number
}

export interface GameState {
  empireName: string
  fleetBattleDoctrine: FleetBattleDoctrine
  fleetBattleXp: number
  /** One-time Alloy Plating refit for the whole armada. */
  fleetAlloyPlating: boolean
  /** True while alloy foundries were short of inputs last cycle (warning already logged). */
  foundryInputShortage: boolean
  titheRate: TitheRate
  imperialEdict: ImperialEdict
  edictCooldownCycles: number
  treasuryLoan?: TreasuryActiveLoan | null
  treasuryLoanLockoutCycles?: number
  treasuryDefaultContentmentCycles?: number
  /** Empire-wide mandate fatigue from sustained warfare (0–100). */
  warWeariness?: number
  /** Mandate cycles since the last assault launch; accelerates weariness decay. */
  warWearinessQuietCycles?: number
  tradePriceIndices: TradePriceIndices
  tickCount: number
  ledgerHistory: LedgerHistoryState
  resources: Resources
  planets: Planet[]
  fleet: Fleet
  shipyardBuild: ShipyardBuildState
  selectedPlanetId: string
  events: GameEvent[]
  research: ResearchState
  mandateGuide: MandateGuideState
  tutorial: TutorialState
  combatTutorial: CombatTutorialState
  chronicle: ChronicleState
  victoryKind: VictoryKind | null
  gameWon: boolean
  gameOver: boolean
  frontier: FrontierState
  starSystems: StarSystem[]
  selectedSystemId: string
  stellarMapView: StellarMapView
  victoryBannerDismissed: boolean
  /** Minimum stockpile per resource; 0 disables the reserve lane. */
  strategicReserveFloors: Resources
  /** Opt-in Merchant Guild delivery contracts. */
  merchantGuild: MerchantGuildState
  /** After-action reports for recent battles (newest first, capped). */
  battleReports: BattleReport[]
}
