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
import type { GameState } from './types'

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

const DEFAULT_RESEARCH: GameState['research'] = { researched: [], current: null, progress: 0 }
const DEFAULT_MANDATE = DEFAULT_MANDATE_GUIDE
const DEFAULT_CHRONICLE = DEFAULT_CHRONICLE_STATE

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

function isStateShape(data: unknown): data is Partial<GameState> {
  if (!data || typeof data !== 'object') return false
  const record = data as Record<string, unknown>
  return Array.isArray(record.planets) && record.resources != null && record.fleet != null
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

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Save file is empty or malformed.' }
  }

  const record = parsed as Record<string, unknown>

  if (record.format === SAVE_FILE_FORMAT && record.version === SAVE_FILE_VERSION) {
    if (!isStateShape(record.state)) {
      return { ok: false, error: 'Save file is missing mandate state data.' }
    }
    return {
      ok: true,
      file: {
        format: SAVE_FILE_FORMAT,
        version: SAVE_FILE_VERSION,
        exportedAt: typeof record.exportedAt === 'string' ? record.exportedAt : '',
        state: record.state as PersistedGameState,
      },
    }
  }

  if (isStateShape(parsed)) {
    return {
      ok: true,
      file: {
        format: SAVE_FILE_FORMAT,
        version: SAVE_FILE_VERSION,
        exportedAt: '',
        state: parsed as PersistedGameState,
      },
    }
  }

  if (isStateShape(record.state)) {
    return {
      ok: true,
      file: {
        format: SAVE_FILE_FORMAT,
        version: SAVE_FILE_VERSION,
        exportedAt: '',
        state: record.state as PersistedGameState,
      },
    }
  }

  return { ok: false, error: 'Unrecognized save file layout.' }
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