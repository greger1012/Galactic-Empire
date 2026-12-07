import { describe, expect, it, vi } from 'vitest'
import baselineSnapshot from './fixtures/lateGameDeterminism.snapshot.json'
import { buildLateGameDeterminismState } from './lateGameBenchmark'
import { toDeterminismSnapshot } from './determinismSnapshot'
import { useBattleStore } from '../store/battleStore'
import { useGameStore } from '../store/gameStore'

describe('determinism snapshot verify', () => {
  it('only adds battleReports relative to baseline', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    })
    useBattleStore.getState().endBattle()
    vi.spyOn(Math, 'random').mockReturnValue(0.42)

    useGameStore.setState({ ...buildLateGameDeterminismState(), paused: false })
    for (let cycle = 0; cycle < 200; cycle++) {
      useGameStore.getState().advanceTick()
    }

    const snapshot = toDeterminismSnapshot(useGameStore.getState())
    const { battleReports, ...withoutReports } = snapshot
    const { battleReports: _ignored, ...baselineWithoutReports } = baselineSnapshot as Record<
      string,
      unknown
    > & { battleReports?: unknown }

    expect(withoutReports).toEqual(baselineWithoutReports)
    expect(Array.isArray(battleReports)).toBe(true)
    vi.restoreAllMocks()
  })
})