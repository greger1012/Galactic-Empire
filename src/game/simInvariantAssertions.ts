import { clampContentment, resolvePlanetContentment } from './contentment'
import { FOUNDING_SYSTEM_ID, getStarSystem } from './starSystems'
import { resolvePlanetInsurrection } from './insurrection'
import { LEDGER_HISTORY_MAX_SAMPLES } from './ledgerHistory'
import {
  TRADABLE_RESOURCES,
  TRADE_PRICE_INDEX_MAX,
  TRADE_PRICE_INDEX_MIN,
  clampPriceIndex,
} from './tradeExchange'
import { normalizeWarWeariness } from './warWeariness'
import { LEDGER_RESOURCES } from './economyLedger'
import { assertMandateStateHealthy } from './saveHealth'
import {
  buildMandateSaveFile,
  extractPersistedState,
  mergePersistedSave,
  parseMandateSaveJson,
  type PersistedGameState,
} from './saveFile'
import { createInitialState } from './initialState'
import type { GameState } from './types'

const PERSISTED_KEYS = Object.keys(
  extractPersistedState(createInitialState())
) as (keyof PersistedGameState)[]

function assertFiniteInValue(value: unknown, path: string): void {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new Error(`Non-finite number at ${path}: ${String(value)}`)
    }
    return
  }
  if (value == null || typeof value !== 'object') return
  if (Array.isArray(value)) {
    value.forEach((entry, index) => assertFiniteInValue(entry, `${path}[${index}]`))
    return
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (key === 'timestamp' || key === 'id' || key === 'message' || key === 'type') continue
    assertFiniteInValue(child, path ? `${path}.${key}` : key)
  }
}

/** Mandate invariants checked after each simulated cycle. */
export function assertSimInvariants(state: GameState): void {
  assertMandateStateHealthy(state)
  assertFiniteInValue(extractPersistedState(state), 'persisted')

  const weariness = normalizeWarWeariness(state.warWeariness)
  if (weariness < 0 || weariness > 100) {
    throw new Error(`warWeariness out of range: ${weariness}`)
  }

  const historyLen = state.ledgerHistory?.samples.length ?? 0
  if (historyLen > LEDGER_HISTORY_MAX_SAMPLES) {
    throw new Error(`ledgerHistory has ${historyLen} samples (max ${LEDGER_HISTORY_MAX_SAMPLES})`)
  }

  if (!state.planets.some((p) => p.id === state.selectedPlanetId)) {
    throw new Error(`selectedPlanetId missing: ${state.selectedPlanetId}`)
  }

  for (const planet of state.planets) {
    const systemId = planet.systemId ?? FOUNDING_SYSTEM_ID
    if (!getStarSystem(state, systemId)) {
      throw new Error(`Planet ${planet.id} references unknown system ${systemId}`)
    }

    if (planet.owner === 'player') {
      const contentment = resolvePlanetContentment(planet)
      if (contentment < 0 || contentment > 100) {
        throw new Error(`contentment out of range on ${planet.id}: ${contentment}`)
      }
      if (planet.contentment !== undefined) {
        const stored = clampContentment(planet.contentment)
        if (Math.abs(stored - planet.contentment) > 0.01) {
          throw new Error(
            `raw contentment not clamped on ${planet.id}: ${planet.contentment}`
          )
        }
      }

      const insurrection = resolvePlanetInsurrection(planet)
      if (insurrection < 0 || insurrection > 100) {
        throw new Error(`insurrection out of range on ${planet.id}: ${insurrection}`)
      }
    }
  }

  for (const resource of TRADABLE_RESOURCES) {
    const index = clampPriceIndex(state.tradePriceIndices[resource])
    if (index < TRADE_PRICE_INDEX_MIN || index > TRADE_PRICE_INDEX_MAX) {
      throw new Error(`trade index out of range for ${resource}: ${index}`)
    }
  }

  const floors = state.strategicReserveFloors
  if (floors) {
    for (const resource of LEDGER_RESOURCES) {
      const floor = floors[resource]
      if (typeof floor !== 'number' || !Number.isFinite(floor) || floor < 0) {
        throw new Error(`invalid strategic reserve floor for ${resource}: ${String(floor)}`)
      }
      if (Math.floor(floor) !== floor) {
        throw new Error(`strategic reserve floor not an integer for ${resource}: ${floor}`)
      }
    }
  }
}

function loadPersistedFromState(state: GameState): GameState {
  const file = buildMandateSaveFile(state)
  const parsed = parseMandateSaveJson(JSON.stringify(file))
  if (!parsed.ok) {
    throw new Error(`save parse failed: ${parsed.error}`)
  }
  return mergePersistedSave(parsed.file.state, createInitialState())
}

/** Save → migrate → load is idempotent on the persisted snapshot. */
export function assertSaveRoundTrip(state: GameState): void {
  const once = loadPersistedFromState(state)
  const twice = loadPersistedFromState(once)
  const afterOnce = extractPersistedState(once)
  const afterTwice = extractPersistedState(twice)
  for (const key of PERSISTED_KEYS) {
    if (JSON.stringify(afterOnce[key]) !== JSON.stringify(afterTwice[key])) {
      throw new Error(`save round-trip mismatch on ${String(key)}`)
    }
  }
}