import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useBattleStore } from '../store/battleStore'
import { useGameStore } from '../store/gameStore'
import { assertMandateStateHealthy } from './saveHealth'
import { buildHistoricSaveFixture, type HistoricSaveKind } from './saveFixtures'
import { createInitialState } from './initialState'
import { mergePersistedSave, parseMandateSaveJson, validateSave } from './saveFile'

const TICK_CYCLES = 20
const VERSIONS = [1, 2, 3, 4, 5, 6, 7] as const
const KINDS: HistoricSaveKind[] = ['minimal', 'mid']

describe('historic save migration chain', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    })
    useBattleStore.getState().endBattle()
    vi.spyOn(Math, 'random').mockReturnValue(0.37)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  for (const version of VERSIONS) {
    for (const kind of KINDS) {
      it(`v${version} ${kind} save migrates and survives ${TICK_CYCLES} cycles`, () => {
        const fixture = buildHistoricSaveFixture(version, kind)
        const json = JSON.stringify(fixture)
        const parsed = parseMandateSaveJson(json)
        expect(parsed.ok).toBe(true)
        if (!parsed.ok) return

        expect(validateSave(fixture).ok).toBe(true)

        const merged = mergePersistedSave(parsed.file.state, createInitialState())
        useGameStore.setState({
          ...merged,
          paused: false,
          tutorial: { completed: true, stepIndex: 0 },
        })

        assertMandateStateHealthy(useGameStore.getState())

        for (let cycle = 0; cycle < TICK_CYCLES; cycle++) {
          useGameStore.getState().advanceTick()
          assertMandateStateHealthy(useGameStore.getState())
        }
      })
    }
  }
})