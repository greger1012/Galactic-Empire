import { createEvent, normalizeFleet } from './engine'
import { mergeFrontierState, spawnNextFrontierWave } from './frontierGeneration'
import { DEFAULT_MANDATE_GUIDE } from './mandateGuide'
import { DEFAULT_COMBAT_TUTORIAL } from './combatTutorial'
import { DEFAULT_CHRONICLE_STATE } from './chronicleMandates'
import { migratePlanetsContentment } from './contentment'
import { normalizeFleetBattleDoctrine } from './doctrine'
import { normalizeFleetBattleXp } from './veterancy'
import { normalizeFleetAlloyPlating } from './alloyPlating'
import { isImperialEdict, normalizeEdictCooldown, normalizeImperialEdict } from './edicts'
import { isTitheRate, normalizeTitheRate } from './tithe'
import {
  normalizeDefaultContentmentCycles,
  normalizeLoanLockout,
  normalizeTreasuryLoan,
} from './treasuryLoans'
import { isGreatWorkId, migratePlanetsGreatWorks } from './greatWorks'
import { migratePlanetsBorderRaids } from './borderRaids'
import {
  normalizeWarWeariness,
  normalizeWarWearinessQuietCycles,
} from './warWeariness'
import { migratePlanetsInsurrection } from './insurrection'
import { isWorldDesignationId, migratePlanetsWorldDesignation } from './worldDesignation'
import { normalizeTradePriceIndices, validateTradePriceIndices } from './tradeExchange'
import {
  FOUNDING_SYSTEM_ID,
  migratePlanetsWithSystemId,
  migrateStarSystemsForSave,
} from './starSystems'
import { createEmptyLedgerHistory, normalizeLedgerHistory } from './ledgerHistory'
import { normalizeShipyardBuild } from './shipyardQueue'
import {
  createDefaultMerchantGuild,
  normalizeMerchantGuild,
  validateMerchantGuild,
} from './merchantGuild'
import {
  createEmptyBattleReports,
  normalizeBattleReports,
  validateBattleReports,
} from './battleReports'
import {
  DEFAULT_STRATEGIC_RESERVE_FLOORS,
  normalizeStrategicReserveFloors,
  validateStrategicReserveFloors,
} from './strategicReserves'
import type { GameState, Planet, Resources } from './types'

export const SAVE_FILE_FORMAT = 'galactic-empire-save'
export const SAVE_FILE_VERSION = 10
export const SAVE_STORAGE_KEY = 'galactic-empire-save-v2'

/** Upper bound for manual import to avoid freezing the UI on hostile files. */
export const MAX_MANDATE_SAVE_IMPORT_BYTES = 8 * 1024 * 1024

export type PersistedGameState = Pick<
  GameState,
  | 'empireName'
  | 'fleetBattleDoctrine'
  | 'fleetBattleXp'
  | 'fleetAlloyPlating'
  | 'foundryInputShortage'
  | 'titheRate'
  | 'imperialEdict'
  | 'edictCooldownCycles'
  | 'treasuryLoan'
  | 'treasuryLoanLockoutCycles'
  | 'treasuryDefaultContentmentCycles'
  | 'warWeariness'
  | 'warWearinessQuietCycles'
  | 'tradePriceIndices'
  | 'tickCount'
  | 'ledgerHistory'
  | 'resources'
  | 'planets'
  | 'fleet'
  | 'shipyardBuild'
  | 'selectedPlanetId'
  | 'events'
  | 'research'
  | 'mandateGuide'
  | 'tutorial'
  | 'combatTutorial'
  | 'chronicle'
  | 'victoryKind'
  | 'gameWon'
  | 'gameOver'
  | 'frontier'
  | 'starSystems'
  | 'selectedSystemId'
  | 'stellarMapView'
  | 'victoryBannerDismissed'
> & {
  /** Present from save v8 onward; older archives omit this field. */
  strategicReserveFloors?: Resources
  /** Present from save v9 onward; older archives omit this field. */
  merchantGuild?: GameState['merchantGuild']
  /** Present from save v10 onward; older archives omit this field. */
  battleReports?: GameState['battleReports']
}

export interface MandateSaveFile {
  format: typeof SAVE_FILE_FORMAT
  version: number
  exportedAt: string
  state: PersistedGameState
}

export type SaveValidationResult =
  | { ok: true; file: MandateSaveFile }
  | { ok: false; error: string }

const DEFAULT_RESEARCH: GameState['research'] = { researched: [], current: null, progress: 0 }
const DEFAULT_MANDATE = DEFAULT_MANDATE_GUIDE
const DEFAULT_CHRONICLE = DEFAULT_CHRONICLE_STATE

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value)
}

function numericObjectValues(value: unknown): boolean {
  if (!isPlainObject(value)) return false
  return Object.values(value).every((entry) => typeof entry === 'number' && Number.isFinite(entry))
}

function validateBuilding(value: unknown): boolean {
  if (!isPlainObject(value)) return false
  return typeof value.type === 'string' && typeof value.level === 'number' && Number.isFinite(value.level)
}

function validatePlanet(value: unknown): boolean {
  if (!isPlainObject(value)) return false
  if (typeof value.id !== 'string' || typeof value.name !== 'string' || typeof value.owner !== 'string') {
    return false
  }
  if ('type' in value && typeof value.type !== 'string') return false
  if ('population' in value && (typeof value.population !== 'number' || !Number.isFinite(value.population))) {
    return false
  }
  if (
    'maxPopulation' in value &&
    (typeof value.maxPopulation !== 'number' || !Number.isFinite(value.maxPopulation))
  ) {
    return false
  }
  if (
    'defenseRating' in value &&
    (typeof value.defenseRating !== 'number' || !Number.isFinite(value.defenseRating))
  ) {
    return false
  }
  if (
    'contentment' in value &&
    (typeof value.contentment !== 'number' || !Number.isFinite(value.contentment))
  ) {
    return false
  }
  if ('worldDesignation' in value && !isWorldDesignationId(value.worldDesignation)) {
    return false
  }
  if (
    'designationRetooling' in value &&
    (typeof value.designationRetooling !== 'number' ||
      !Number.isFinite(value.designationRetooling))
  ) {
    return false
  }
  if ('greatWorkId' in value && value.greatWorkId !== undefined && !isGreatWorkId(value.greatWorkId)) {
    return false
  }
  if (
    'greatWorkCyclesRemaining' in value &&
    (typeof value.greatWorkCyclesRemaining !== 'number' ||
      !Number.isFinite(value.greatWorkCyclesRemaining))
  ) {
    return false
  }
  if ('buildings' in value) {
    if (!Array.isArray(value.buildings) || !value.buildings.every(validateBuilding)) return false
  }
  return true
}

function validateOptionalBoolean(record: Record<string, unknown>, key: string): boolean {
  return !(key in record) || typeof record[key] === 'boolean'
}

function validateOptionalString(record: Record<string, unknown>, key: string): boolean {
  return !(key in record) || typeof record[key] === 'string'
}

function validateOptionalNumber(record: Record<string, unknown>, key: string): boolean {
  return !(key in record) || (typeof record[key] === 'number' && Number.isFinite(record[key] as number))
}

export function validatePersistedState(value: unknown): { ok: true; state: PersistedGameState } | { ok: false; error: string } {
  if (!isPlainObject(value)) {
    return { ok: false, error: 'Save file is missing mandate state data.' }
  }

  if (!numericObjectValues(value.resources)) {
    return { ok: false, error: 'Save file has invalid resource totals.' }
  }
  if (!numericObjectValues(value.fleet)) {
    return { ok: false, error: 'Save file has invalid fleet counts.' }
  }
  if (!Array.isArray(value.planets) || value.planets.length === 0 || !value.planets.every(validatePlanet)) {
    return { ok: false, error: 'Save file has invalid world data.' }
  }

  if (!validateOptionalString(value, 'empireName')) {
    return { ok: false, error: 'Save file has an invalid empire name.' }
  }
  if (!validateOptionalNumber(value, 'tickCount')) {
    return { ok: false, error: 'Save file has an invalid tick count.' }
  }
  if (!validateOptionalString(value, 'selectedPlanetId')) {
    return { ok: false, error: 'Save file has an invalid selected throne world.' }
  }
  if (value.events !== undefined && !Array.isArray(value.events)) {
    return { ok: false, error: 'Save file has invalid chronicle entries.' }
  }
  if (value.research !== undefined && !isPlainObject(value.research)) {
    return { ok: false, error: 'Save file has invalid research data.' }
  }
  if (!validateOptionalBoolean(value, 'gameWon') || !validateOptionalBoolean(value, 'gameOver')) {
    return { ok: false, error: 'Save file has invalid mandate status flags.' }
  }
  if (!validateOptionalBoolean(value, 'victoryBannerDismissed')) {
    return { ok: false, error: 'Save file has invalid victory banner state.' }
  }
  if (
    !validateOptionalBoolean(value, 'fleetAlloyPlating') ||
    !validateOptionalBoolean(value, 'foundryInputShortage')
  ) {
    return { ok: false, error: 'Save file has invalid alloy industry state.' }
  }
  if ('titheRate' in value && value.titheRate !== undefined && !isTitheRate(value.titheRate)) {
    return { ok: false, error: 'Save file has an invalid tithe rate.' }
  }
  if (
    'imperialEdict' in value &&
    value.imperialEdict !== undefined &&
    !isImperialEdict(value.imperialEdict)
  ) {
    return { ok: false, error: 'Save file has an invalid imperial edict.' }
  }
  if (
    'edictCooldownCycles' in value &&
    value.edictCooldownCycles !== undefined &&
  (typeof value.edictCooldownCycles !== 'number' || !Number.isFinite(value.edictCooldownCycles))
  ) {
    return { ok: false, error: 'Save file has an invalid edict cooldown.' }
  }
  if (
    'tradePriceIndices' in value &&
    value.tradePriceIndices !== undefined &&
    validateTradePriceIndices(value.tradePriceIndices) === null
  ) {
    return { ok: false, error: 'Save file has invalid trade exchange price indices.' }
  }
  if (
    'strategicReserveFloors' in value &&
    value.strategicReserveFloors !== undefined &&
    !validateStrategicReserveFloors(value.strategicReserveFloors)
  ) {
    return { ok: false, error: 'Save file has invalid strategic reserve floors.' }
  }
  if (
    'merchantGuild' in value &&
    value.merchantGuild !== undefined &&
    !validateMerchantGuild(value.merchantGuild)
  ) {
    return { ok: false, error: 'Save file has invalid merchant guild contracts.' }
  }
  if (
    'battleReports' in value &&
    value.battleReports !== undefined &&
    !validateBattleReports(value.battleReports)
  ) {
    return { ok: false, error: 'Save file has invalid battle reports.' }
  }

  return { ok: true, state: value as PersistedGameState }
}

function isSupportedSaveVersion(version: unknown): version is number {
  return typeof version === 'number' && Number.isInteger(version) && version >= 1 && version <= SAVE_FILE_VERSION
}

export function validateSave(raw: unknown): SaveValidationResult {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Save file is empty or malformed.' }
  }

  const record = raw as Record<string, unknown>

  if ('format' in record) {
    if (record.format !== SAVE_FILE_FORMAT) {
      return { ok: false, error: 'This file is not a Galactic Empire mandate save.' }
    }
    if (!isSupportedSaveVersion(record.version)) {
      return {
        ok: false,
        error: `Unsupported save version (expected ${SAVE_FILE_VERSION}).`,
      }
    }

    const stateResult = validatePersistedState(record.state)
    if (!stateResult.ok) return stateResult

    return {
      ok: true,
      file: {
        format: SAVE_FILE_FORMAT,
        version: record.version,
        exportedAt: typeof record.exportedAt === 'string' ? record.exportedAt : '',
        state: stateResult.state,
      },
    }
  }

  const bareState = validatePersistedState(raw)
  if (bareState.ok) {
    return {
      ok: true,
      file: {
        format: SAVE_FILE_FORMAT,
        version: SAVE_FILE_VERSION,
        exportedAt: '',
        state: bareState.state,
      },
    }
  }

  if ('state' in record) {
    const wrapped = validatePersistedState(record.state)
    if (wrapped.ok) {
      return {
        ok: true,
        file: {
          format: SAVE_FILE_FORMAT,
          version: SAVE_FILE_VERSION,
          exportedAt: typeof record.exportedAt === 'string' ? record.exportedAt : '',
          state: wrapped.state,
        },
      }
    }
  }

  return { ok: false, error: 'Unrecognized save file layout.' }
}

export function extractPersistedState(state: GameState) {
  return {
    empireName: state.empireName,
    fleetBattleDoctrine: state.fleetBattleDoctrine,
    fleetBattleXp: state.fleetBattleXp,
    fleetAlloyPlating: state.fleetAlloyPlating,
    foundryInputShortage: state.foundryInputShortage,
    titheRate: state.titheRate,
    imperialEdict: state.imperialEdict,
    edictCooldownCycles: state.edictCooldownCycles,
    treasuryLoan: state.treasuryLoan ?? null,
    treasuryLoanLockoutCycles: state.treasuryLoanLockoutCycles ?? 0,
    treasuryDefaultContentmentCycles: state.treasuryDefaultContentmentCycles ?? 0,
    warWeariness: state.warWeariness ?? 0,
    warWearinessQuietCycles: state.warWearinessQuietCycles ?? 0,
    tradePriceIndices: state.tradePriceIndices,
    tickCount: state.tickCount,
    ledgerHistory: state.ledgerHistory ?? createEmptyLedgerHistory(),
    resources: state.resources,
    planets: state.planets,
    fleet: state.fleet,
    shipyardBuild: state.shipyardBuild,
    selectedPlanetId: state.selectedPlanetId,
    events: state.events,
    research: state.research,
    mandateGuide: state.mandateGuide,
    tutorial: state.tutorial,
    combatTutorial: state.combatTutorial,
    chronicle: state.chronicle,
    victoryKind: state.victoryKind,
    gameWon: state.gameWon,
    gameOver: state.gameOver,
    frontier: state.frontier,
    starSystems: state.starSystems,
    selectedSystemId: state.selectedSystemId,
    stellarMapView: state.stellarMapView,
    victoryBannerDismissed: state.victoryBannerDismissed,
    strategicReserveFloors: state.strategicReserveFloors,
    merchantGuild: state.merchantGuild,
    battleReports: state.battleReports,
  }
}

/** Version 8 adds strategic reserve floors; v9 adds merchant guild; v10 adds battle reports. */
export function migrateMandateSaveFile(file: MandateSaveFile): MandateSaveFile {
  const floors =
    file.version < 8
      ? { ...DEFAULT_STRATEGIC_RESERVE_FLOORS }
      : normalizeStrategicReserveFloors(file.state.strategicReserveFloors)

  const guild =
    file.version < 9
      ? createDefaultMerchantGuild()
      : normalizeMerchantGuild(file.state.merchantGuild)

  const battleReports =
    file.version < 10
      ? createEmptyBattleReports()
      : normalizeBattleReports(file.state.battleReports)

  return {
    ...file,
    version: SAVE_FILE_VERSION,
    state: {
      ...file.state,
      strategicReserveFloors: floors,
      merchantGuild: guild,
      battleReports,
    },
  }
}

/** Saves from before the alloy industry carry no alloy stockpile; every other total is kept as-is. */
function withAlloyStockpile(resources: Resources): Resources {
  const alloys = (resources as Partial<Resources>).alloys
  return {
    ...resources,
    alloys: typeof alloys === 'number' && Number.isFinite(alloys) ? alloys : 0,
  }
}

export function mergePersistedSave(
  persisted: Partial<GameState> | null | undefined,
  current: GameState
): GameState {
  if (persisted == null) return current
  const saved = persisted
  const planets: Planet[] = migratePlanetsBorderRaids(
    migratePlanetsInsurrection(
      migratePlanetsGreatWorks(
        migratePlanetsWorldDesignation(
          migratePlanetsContentment(migratePlanetsWithSystemId(saved.planets ?? current.planets))
        )
      )
    )
  ).map((planet) => {
    const template = current.planets.find((candidate) => candidate.id === planet.id)
    return {
      ...template,
      ...planet,
      buildings: Array.isArray(planet.buildings) ? planet.buildings : (template?.buildings ?? []),
      type: planet.type ?? template?.type ?? 'terran',
      population: planet.population ?? template?.population ?? 1000,
      maxPopulation: planet.maxPopulation ?? template?.maxPopulation ?? 5000,
      defenseRating: planet.defenseRating ?? template?.defenseRating ?? 15,
      systemId: (planet.systemId ?? template?.systemId ?? FOUNDING_SYSTEM_ID) as string,
      name: planet.name ?? template?.name ?? planet.id,
    } as Planet
  })
  const starSystems = migrateStarSystemsForSave(saved.starSystems)
  const frontier = mergeFrontierState(saved.frontier)
  let mergedPlanets = planets
  let mergedFrontier = frontier
  let extraEvents: GameState['events'] = []

  if (planets.filter((p) => p.owner === 'enemy').length === 0) {
    const spawned = spawnNextFrontierWave(planets, frontier, FOUNDING_SYSTEM_ID)
    mergedPlanets = spawned.planets
    mergedFrontier = spawned.frontier
    extraEvents = spawned.events
  }

  return {
    ...current,
    ...saved,
    fleet: normalizeFleet(saved.fleet, current.fleet),
    resources: withAlloyStockpile(saved.resources ?? current.resources),
    planets: mergedPlanets,
    starSystems,
    selectedSystemId: saved.selectedSystemId ?? FOUNDING_SYSTEM_ID,
    stellarMapView: saved.stellarMapView ?? 'galaxy',
    frontier: mergedFrontier,
    events:
      extraEvents.length > 0
        ? [...extraEvents, ...(saved.events ?? current.events)].slice(0, 50)
        : (saved.events ?? current.events),
    research: saved.research ?? DEFAULT_RESEARCH,
    mandateGuide: saved.mandateGuide ?? DEFAULT_MANDATE,
    tutorial: saved.tutorial ?? { completed: true, stepIndex: 0 },
    combatTutorial:
      saved.combatTutorial ??
      (saved.mandateGuide?.invasionIssued
        ? { orbitalDoctrine: true, orbitalTactical: true, groundAssault: true }
        : { ...DEFAULT_COMBAT_TUTORIAL }),
    chronicle: {
      completed: saved.chronicle?.completed ?? [...DEFAULT_CHRONICLE.completed],
      frontierCompleted:
        saved.chronicle?.frontierCompleted ?? [...DEFAULT_CHRONICLE.frontierCompleted],
      bossesDefeated: saved.chronicle?.bossesDefeated ?? DEFAULT_CHRONICLE.bossesDefeated,
    },
    victoryKind: saved.victoryKind ?? null,
    victoryBannerDismissed: saved.victoryBannerDismissed ?? false,
    fleetBattleDoctrine: normalizeFleetBattleDoctrine(saved.fleetBattleDoctrine),
    fleetBattleXp: normalizeFleetBattleXp(saved.fleetBattleXp),
    fleetAlloyPlating: normalizeFleetAlloyPlating(saved.fleetAlloyPlating),
    foundryInputShortage: saved.foundryInputShortage === true,
    titheRate: normalizeTitheRate(saved.titheRate),
    imperialEdict: normalizeImperialEdict(saved.imperialEdict),
    edictCooldownCycles: normalizeEdictCooldown(saved.edictCooldownCycles),
    tradePriceIndices: normalizeTradePriceIndices(saved.tradePriceIndices),
    treasuryLoan: normalizeTreasuryLoan(saved.treasuryLoan),
    treasuryLoanLockoutCycles: normalizeLoanLockout(saved.treasuryLoanLockoutCycles),
    treasuryDefaultContentmentCycles: normalizeDefaultContentmentCycles(
      saved.treasuryDefaultContentmentCycles
    ),
    warWeariness: normalizeWarWeariness(saved.warWeariness),
    warWearinessQuietCycles: normalizeWarWearinessQuietCycles(saved.warWearinessQuietCycles),
    shipyardBuild: normalizeShipyardBuild(saved.shipyardBuild),
    ledgerHistory: normalizeLedgerHistory(saved.ledgerHistory),
    strategicReserveFloors: normalizeStrategicReserveFloors(
      saved.strategicReserveFloors ?? current.strategicReserveFloors
    ),
    merchantGuild: normalizeMerchantGuild(saved.merchantGuild ?? current.merchantGuild),
    battleReports: normalizeBattleReports(saved.battleReports ?? current.battleReports),
  }
}

export function buildMandateSaveFile(state: GameState): MandateSaveFile {
  return {
    format: SAVE_FILE_FORMAT,
    version: SAVE_FILE_VERSION,
    exportedAt: new Date().toISOString(),
    state: extractPersistedState(state),
  }
}

export function parseMandateSaveJson(
  raw: string
): { ok: true; file: MandateSaveFile } | { ok: false; error: string } {
  if (raw.length > MAX_MANDATE_SAVE_IMPORT_BYTES) {
    return {
      ok: false,
      error: `Save file is too large to import (max ${Math.round(MAX_MANDATE_SAVE_IMPORT_BYTES / (1024 * 1024))} MB).`,
    }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { ok: false, error: 'File is not valid JSON.' }
  }

  const validated = validateSave(parsed)
  if (!validated.ok) return validated
  return { ok: true, file: migrateMandateSaveFile(validated.file) }
}

export function mandateSaveFilename(empireName: string): string {
  const slug = empireName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32)
  const stamp = new Date().toISOString().slice(0, 10)
  return `galactic-empire-${slug || 'mandate'}-${stamp}.json`
}

export function downloadMandateSave(file: MandateSaveFile): void {
  const blob = new Blob([JSON.stringify(file, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = mandateSaveFilename(file.state.empireName ?? 'Solar Ascendancy')
  link.click()
  URL.revokeObjectURL(url)
}

export function importSuccessEvent(empireName: string): ReturnType<typeof createEvent> {
  return createEvent('success', `Mandate archive restored: ${empireName}. Throne law resumes.`)
}
