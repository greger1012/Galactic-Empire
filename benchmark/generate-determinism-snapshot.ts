import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, vi } from 'vitest'
import { useBattleStore } from '../src/store/battleStore'
import { useGameStore } from '../src/store/gameStore'
import { buildLateGameDeterminismState } from '../src/game/lateGameBenchmark'
import { toDeterminismSnapshot } from '../src/game/determinismSnapshot'

const SIM_CYCLES = 200

describe('generate determinism snapshot', () => {
  it('writes fixture once', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    })
    vi.spyOn(Math, 'random').mockReturnValue(0.42)

    useBattleStore.getState().endBattle()
    useGameStore.setState({ ...buildLateGameDeterminismState(), paused: false })

    for (let cycle = 0; cycle < SIM_CYCLES; cycle++) {
      useGameStore.getState().advanceTick()
    }

    const snapshot = toDeterminismSnapshot(useGameStore.getState())
    const target = resolve(process.cwd(), 'src/game/fixtures/lateGameDeterminism.snapshot.json')
    writeFileSync(target, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8')
    process.stdout.write(`Wrote ${target}\n`)

    vi.restoreAllMocks()
  })
})