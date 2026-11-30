import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import baselineSnapshot from './fixtures/lateGameDeterminism.snapshot.json'
import { buildLateGameDeterminismState } from './lateGameBenchmark'
import { toDeterminismSnapshot } from './determinismSnapshot'
import { useBattleStore } from '../store/battleStore'
import { useGameStore } from '../store/gameStore'

const SIM_CYCLES = 200

describe('late-game determinism', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    })
    useBattleStore.getState().endBattle()
    vi.spyOn(Math, 'random').mockReturnValue(0.42)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it(`matches the baseline snapshot after ${SIM_CYCLES} mandate cycles`, () => {
    useGameStore.setState({ ...buildLateGameDeterminismState(), paused: false })

    for (let cycle = 0; cycle < SIM_CYCLES; cycle++) {
      useGameStore.getState().advanceTick()
    }

    expect(toDeterminismSnapshot(useGameStore.getState())).toEqual(baselineSnapshot)
  })
})