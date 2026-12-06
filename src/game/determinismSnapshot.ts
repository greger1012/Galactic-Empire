import { extractPersistedState } from './saveFile'
import type { GameState } from './types'

/** Strips volatile event identifiers so two runs can be compared. */
export function toDeterminismSnapshot(state: GameState) {
  const persisted = extractPersistedState(state)
  return {
    ...persisted,
    events: persisted.events.map((event) => ({
      type: event.type,
      message: event.message,
    })),
  }
}