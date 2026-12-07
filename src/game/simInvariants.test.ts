import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createInitialState } from './initialState'
import { runWithSeededRandom, SeededRng } from './seededRandom'
import { resetShipyardOrderIdsForTests } from './shipyardQueue'
import { assertSaveRoundTrip, assertSimInvariants } from './simInvariantAssertions'
import { playRandomLegalActions, resolveActiveCombat } from './simPlayerTestUtils'
import { useBattleStore } from '../store/battleStore'
import { useGameStore } from '../store/gameStore'

export const SIM_INVARIANT_SEEDS = Array.from({ length: 20 }, (_, index) => 42_001 + index * 6151)
export const SIM_INVARIANT_CYCLES = 300
const MAX_ACTIONS_PER_CYCLE = 4

function prepareNewMandate(seed: number): void {
  useGameStore.getState().resetGame()
  useBattleStore.getState().endBattle()
  resetShipyardOrderIdsForTests()
  useGameStore.setState({
    empireName: `Invariant Sim ${seed}`,
    paused: false,
    tutorial: { completed: true, stepIndex: 0 },
  })
}

describe('simulation invariants (seeded chaos player)', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    })
    resetShipyardOrderIdsForTests()
    useBattleStore.getState().endBattle()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  for (const seed of SIM_INVARIANT_SEEDS) {
    it(`seed ${seed} stays healthy for ${SIM_INVARIANT_CYCLES} mandate cycles`, { timeout: 60_000 }, () => {
      const rng = new SeededRng(seed)

      runWithSeededRandom(rng, () => {
        prepareNewMandate(seed)
        assertSimInvariants(useGameStore.getState())
        assertSaveRoundTrip(useGameStore.getState())

        for (let cycle = 0; cycle < SIM_INVARIANT_CYCLES; cycle++) {
          playRandomLegalActions(rng.fork(cycle + 1), MAX_ACTIONS_PER_CYCLE)
          resolveActiveCombat(rng.fork(cycle + 10_001))

          const store = useGameStore.getState()
          if (!store.gameOver) {
            store.advanceTick()
          }

          const afterTick = useGameStore.getState()
          try {
            assertSimInvariants(afterTick)
            assertSaveRoundTrip(afterTick)
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error)
            throw new Error(`seed ${seed} cycle ${cycle + 1}: ${message}`)
          }
        }
      })
    })
  }

  it('baseline initial state satisfies invariants before play', () => {
    const initial = createInitialState()
    assertSimInvariants(initial)
    assertSaveRoundTrip(initial)
    expect(initial.tickCount).toBe(0)
  })
})