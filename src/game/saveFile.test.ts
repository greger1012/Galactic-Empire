import { describe, expect, it } from 'vitest'
import { createInitialState } from './initialState'
import {
  SAVE_FILE_FORMAT,
  SAVE_FILE_VERSION,
  buildMandateSaveFile,
  extractPersistedState,
  mergePersistedSave,
  parseMandateSaveJson,
} from './saveFile'

describe('mandate save export/import', () => {
  it('round-trips persisted state through JSON export', () => {
    const initial = createInitialState()
    initial.tickCount = 42
    initial.resources.credits = 99
    initial.empireName = 'Test Ascendancy'

    const file = buildMandateSaveFile(initial)
    expect(file.format).toBe(SAVE_FILE_FORMAT)
    expect(file.version).toBe(SAVE_FILE_VERSION)

    const parsed = parseMandateSaveJson(JSON.stringify(file))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return

    const merged = mergePersistedSave(parsed.file.state, createInitialState())
    expect(merged.tickCount).toBe(42)
    expect(merged.resources.credits).toBe(99)
    expect(merged.empireName).toBe('Test Ascendancy')
    expect(merged.planets.length).toBeGreaterThan(0)
    expect(merged.selectedSystemId).toBe(initial.selectedSystemId)
  })

  it('extractPersistedState captures the fields needed to restore a mandate', () => {
    const state = createInitialState()
    const persisted = extractPersistedState(state)
    expect(persisted.tickCount).toBe(state.tickCount)
    expect(persisted.planets).toEqual(state.planets)
    expect(persisted.fleet).toEqual(state.fleet)
    expect(persisted.research).toEqual(state.research)
  })

  it('rejects malformed save JSON', () => {
    const result = parseMandateSaveJson('{not json')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/JSON/i)
  })
})