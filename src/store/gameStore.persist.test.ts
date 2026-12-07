import { describe, expect, it, vi } from 'vitest'
import {
  SAVE_STORAGE_BACKUP_KEY,
  consumePersistRecoveryMessage,
  createMandatePersistStorage,
} from '../game/mandatePersistStorage'
import { SAVE_STORAGE_KEY } from '../game/saveFile'
import { createInitialState } from '../game/initialState'
import { extractPersistedState } from '../game/saveFile'

describe('mandate autosave recovery', () => {
  it('backs up corrupt JSON and schedules a recovery notice', () => {
    const storage = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    })

    storage.set(SAVE_STORAGE_KEY, '{corrupt')

    const persistStorage = createMandatePersistStorage()
    const loaded = persistStorage.getItem(SAVE_STORAGE_KEY)
    expect(loaded).toBe(null)
    expect(storage.get(SAVE_STORAGE_BACKUP_KEY)).toBe('{corrupt')
    expect(storage.has(SAVE_STORAGE_KEY)).toBe(false)
    expect(consumePersistRecoveryMessage()).toMatch(/stored mandate could not be read/i)

    vi.unstubAllGlobals()
  })

  it('backs up invalid persisted state shapes', () => {
    const storage = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    })

    const corrupt = JSON.stringify({ state: { tickCount: 1, resources: 'nope' }, version: 0 })
    storage.set(SAVE_STORAGE_KEY, corrupt)

    const persistStorage = createMandatePersistStorage()
    expect(persistStorage.getItem(SAVE_STORAGE_KEY)).toBe(null)
    expect(storage.get(SAVE_STORAGE_BACKUP_KEY)).toBe(corrupt)

    vi.unstubAllGlobals()
  })

  it('returns valid autosave payloads unchanged', async () => {
    const storage = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    })

    const payload = {
      state: { ...extractPersistedState(createInitialState()), tickCount: 88 },
      version: 0,
    }
    storage.set(SAVE_STORAGE_KEY, JSON.stringify(payload))

    const persistStorage = createMandatePersistStorage()
    const loaded = persistStorage.getItem(SAVE_STORAGE_KEY)
    const resolved =
      loaded instanceof Promise
        ? await loaded
        : (loaded as { state: { tickCount: number } } | null)
    expect(resolved).not.toBeNull()
    expect(resolved!.state.tickCount).toBe(88)
    expect(storage.has(SAVE_STORAGE_BACKUP_KEY)).toBe(false)

    vi.unstubAllGlobals()
  })
})