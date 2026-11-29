import { describe, expect, it } from 'vitest'
import { createInitialState } from './initialState'
import { canAdvanceMandateCycle } from './mandateClock'
import { useGameStore } from '../store/gameStore'

describe('canAdvanceMandateCycle', () => {
  it('blocks ticks while the session clock is paused', () => {
    expect(canAdvanceMandateCycle(true)).toBe(false)
    expect(canAdvanceMandateCycle(false)).toBe(true)
  })
})

describe('gameStore advanceTick when paused', () => {
  it('does not advance tick count or resources', () => {
    const initial = createInitialState()
    initial.tutorial.completed = true
    useGameStore.setState({ ...initial, paused: true, lastSavedAtMs: null })

    const beforeTick = useGameStore.getState().tickCount
    const beforeResources = { ...useGameStore.getState().resources }

    useGameStore.getState().advanceTick()

    const after = useGameStore.getState()
    expect(after.tickCount).toBe(beforeTick)
    expect(after.resources).toEqual(beforeResources)
  })

  it('advances again after resuming', () => {
    useGameStore.setState({ paused: false })
    const beforeTick = useGameStore.getState().tickCount
    useGameStore.getState().advanceTick()
    expect(useGameStore.getState().tickCount).toBe(beforeTick + 1)
  })
})