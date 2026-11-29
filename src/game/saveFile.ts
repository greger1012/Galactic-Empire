import { createEvent } from './engine'
import { mergeFrontierState, spawnNextFrontierWave } from './frontierGeneration'
import { DEFAULT_MANDATE_GUIDE } from './mandateGuide'
import { DEFAULT_COMBAT_TUTORIAL } from './combatTutorial'
import { DEFAULT_CHRONICLE_STATE } from './chronicleMandates'
import {
  FOUNDING_SYSTEM_ID,
  migratePlanetsWithSystemId,
  migrateStarSystemsForSave,
} from './starSystems'
import type { Fleet, GameState, Resources } from './types'

export const SAVE_FILE_FORMAT = 'galactic-empire-save'
export const SAVE_FILE_VERSION = 2
export const SAVE_STORAGE_KEY = 'galactic-empire-save-v2'

export type PersistedGameState = Pick<
  GameState,
  | 'empireName'
  | 'tickCount'
  | 'resources'
  | 'planets'
  | 'fleet'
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
>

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

const RESOURCE_KEYS = ['minerals', 'energy', 'food', 'credits'] as const satisfies readonly (keyof Resources)[]
const FLEET_KEYS = ['scout', 'frigate', 'destroyer', 'carrier'] as const satisfies readonly (keyof Fleet)[]

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value)
}

function validateResources(value: unknown): value is Resources {
  if (!isPlainObject(value)) return false
  return RESOURCE_KEYS.every((key) => typeof value[key] === 'number' && Number.isFinite(value[key] as number))
}

function validateFleet(value: unknown): value is Fleet {
  if (!isPlainObject(value)) return false
  return FLEET_KEYS.every((key) => typeof value[key] === 'number' && Number.isFinite(value[key] as number))
}

function validateBuilding(value: unknown): boolean {
  if (!isPlainObject(value)) return false
  return typeof value.type === 'string' && typeof value.level === 'number' && Number.isFinite(value.level)
}

function validatePlanet(value: unknown): boolean {
  if (!isPlainObject(value)) return false
  if (typeof value.id !== 'string' || typeof value.name !== 'string') return false
  if (typeof value.type !== 'string' || typeof value.owner !== 'string') return false
  if (
    typeof value.population !== 'number' ||
    !Number.isFinite(value.population) ||
    typeof value.maxPopulation !== 'number' ||
    !Number.isFinite(value.maxPopulation)
  ) {
    return false
  }
  if (typeof value.defenseRating !== 'number' || !Number.isFinite(value.defenseRating)) return false
  if (!Array.isArray(value.buildings) || !value.buildings.every(validateBuilding)) return false
  return true
}

function validateOptionalBoolean(record: Record<string, unknown>, key: string): boolean {
  return !(key in record) || typeof record[key] === 'boolean'
}

function validatePersistedState(value: unknown): { ok: true; state: PersistedGameState } | { ok: false; error: string } {
  if (!isPlainObject(value)) {
    return { ok: false, error: 'Save file is missing mandate state data.' }
  }

  if (typeof value.empireName !== 'string' || value.empireName.length === 0) {
    return { ok: false, error: 'Save file is missing an empire name.' }
  }
  if (typeof value.tickCount !== 'number' || !Number.isFinite(value.tickCount)) {
    return { ok: false, error: 'Save file has an invalid tick count.' }
  }
  if (typeof value.selectedPlanetId !== 'string') {
    return { ok: false, error: 'Save file is missing a selected throne world.' }
  }
  if (!validateResources(value.resources)) {
    return { ok: false, error: 'Save file has invalid resource totals.' }
  }
  if (!validateFleet(value.fleet)) {
    return { ok: false, error: 'Save file has invalid fleet counts.' }
  }
  if (!Array.isArray(value.planets) || value.planets.length === 0 || !value.planets.every(validatePlanet)) {
    return { ok: false, error: 'Save file has invalid world data.' }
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

  return { ok: true, state: value as PersistedGameState }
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
    if (typeof record.version !== 'number' || record.version !== SAVE_FILE_VERSION) {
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
        version: SAVE_FILE_VERSION,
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
    tickCount: state.tickCount,
    resources: state.resources,
    planets: state.planets,
    fleet: state.fleet,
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
  }
}

export function mergePersistedSave(
  persisted: Partial<GameState> | null | undefined,
  current: GameState
): GameState {
  if (persisted == null) return current
  const saved = persisted
  let planets = migratePlanetsWithSystemId(saved.planets ?? current.planets)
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
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { ok: false, error: 'File is not valid JSON.' }
  }

  return validateSave(parsed)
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