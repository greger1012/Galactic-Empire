import { createJSONStorage, type PersistStorage } from 'zustand/middleware'
import type { PersistedGameState } from './saveFile'
import { SAVE_STORAGE_KEY, validatePersistedState } from './saveFile'

export const SAVE_STORAGE_BACKUP_KEY = `${SAVE_STORAGE_KEY}-corrupt-backup`

const RECOVERY_MESSAGE =
  'Stored mandate could not be read; started a fresh game. Your previous data was kept under a backup key in browser storage.'

let pendingPersistRecoveryMessage: string | null = null

export function consumePersistRecoveryMessage(): string | null {
  const message = pendingPersistRecoveryMessage
  pendingPersistRecoveryMessage = null
  return message
}

function backupCorruptMandateSave(storageKey: string): void {
  try {
    const raw = localStorage.getItem(storageKey)
    if (raw !== null) {
      localStorage.setItem(SAVE_STORAGE_BACKUP_KEY, raw)
    }
    localStorage.removeItem(storageKey)
  } catch {
    // Best-effort backup; ignore quota errors.
  }
}

function markCorruptRecovery(): void {
  pendingPersistRecoveryMessage = RECOVERY_MESSAGE
}

function fallbackStateStorage(): Storage {
  const memory = new Map<string, string>()
  return {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => {
      memory.set(key, value)
    },
    removeItem: (key) => {
      memory.delete(key)
    },
    length: 0,
    clear: () => memory.clear(),
    key: () => null,
  } as Storage
}

function resolveBaseStorage(): PersistStorage<PersistedGameState> {
  const base = createJSONStorage<PersistedGameState>(() => {
    try {
      return localStorage
    } catch {
      return fallbackStateStorage()
    }
  })
  if (base) return base
  return createJSONStorage<PersistedGameState>(() => fallbackStateStorage())!
}

export function createMandatePersistStorage(): PersistStorage<PersistedGameState> {
  const base = resolveBaseStorage()

  return {
    getItem: (name) => {
      try {
        const loaded = base.getItem(name)
        const finish = (parsed: { state: PersistedGameState } | null) => {
          if (parsed === null) {
            return null
          }
          const check = validatePersistedState(parsed.state)
          if (!check.ok) {
            backupCorruptMandateSave(name)
            markCorruptRecovery()
            return null
          }
          return parsed
        }

        if (loaded instanceof Promise) {
          return loaded
            .then((parsed) => finish(parsed as { state: PersistedGameState } | null))
            .catch(() => {
              backupCorruptMandateSave(name)
              markCorruptRecovery()
              return null
            })
        }

        return finish(loaded as { state: PersistedGameState } | null)
      } catch {
        backupCorruptMandateSave(name)
        markCorruptRecovery()
        return null
      }
    },
    setItem: base.setItem,
    removeItem: base.removeItem,
  }
}

/** Lazy storage so unit tests can stub localStorage before first persist access. */
export const lazyMandatePersistStorage: PersistStorage<PersistedGameState> = {
  getItem: (name) => createMandatePersistStorage().getItem(name),
  setItem: (name, value) => createMandatePersistStorage().setItem(name, value),
  removeItem: (name) => createMandatePersistStorage().removeItem(name),
}