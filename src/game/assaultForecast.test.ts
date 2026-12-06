import { afterEach, describe, expect, it, vi } from 'vitest'
import { useGameStore } from '../store/gameStore'
import { createInitialState } from './initialState'
import {
  ASSAULT_FORECAST_SAMPLES,
  buildAssaultForecast,
  simulateAssaultTrial,
} from './assaultForecast'
import { runWithSeededRandom, SeededRng } from './seededRandom'
import { getTechModifiers } from './research'
import { DEFAULT_FLEET_BATTLE_DOCTRINE } from './doctrine'

describe('assaultForecast', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  function sampleInput() {
    const state = createInitialState()
    state.fleet = { scout: 2, frigate: 3, destroyer: 2, carrier: 0, battleship: 0 }
    const target = state.planets.find((p) => p.id === 'kryll-prime')
    if (!target) throw new Error('missing enemy planet')
    return {
      target,
      planets: state.planets,
      fleet: state.fleet,
      mods: getTechModifiers(state.research.researched),
      warWeariness: 12,
      fleetBattleDoctrine: DEFAULT_FLEET_BATTLE_DOCTRINE,
      fleetBattleXp: state.fleetBattleXp,
      fleetAlloyPlating: false,
    }
  }

  it('does not mutate game store state or global RNG', () => {
    useGameStore.setState(createInitialState())
    const before = useGameStore.getState()
    const storeSnapshot = {
      fleet: { ...before.fleet },
      warWeariness: before.warWeariness,
      resources: { ...before.resources },
      planets: before.planets.map((p) => ({ ...p, buildings: p.buildings.map((b) => ({ ...b })) })),
    }

    buildAssaultForecast({ ...sampleInput(), samples: 8, seed: 42 })

    const after = useGameStore.getState()
    expect({
      fleet: after.fleet,
      warWeariness: after.warWeariness,
      resources: after.resources,
      planets: after.planets.map((p) => ({ ...p, buildings: p.buildings.map((b) => ({ ...b })) })),
    }).toEqual(storeSnapshot)
  })

  it('keeps monte carlo rolls off the global Math.random stream', () => {
    let globalRolls = 0
    vi.spyOn(Math, 'random').mockImplementation(() => {
      globalRolls += 1
      return 0.5
    })

    runWithSeededRandom(new SeededRng(99), () => {
      for (let i = 0; i < 20; i++) Math.random()
    })

    expect(globalRolls).toBe(0)
  })

  it('matches direct trial odds for the same seed and sample count', () => {
    const input = sampleInput()
    const samples = 64
    const seed = 991_337
    const forecast = buildAssaultForecast({ ...input, samples, seed })

    let wins = 0
    const base = new SeededRng(seed)
    for (let i = 0; i < samples; i++) {
      if (simulateAssaultTrial(input, base.fork(i + 1)).success) wins += 1
    }

    expect(forecast.successChance).toBeCloseTo(wins / samples, 10)
  })

  it('is reproducible for a fixed seed', () => {
    const input = sampleInput()
    const first = buildAssaultForecast({ ...input, samples: 24, seed: 7 })
    const second = buildAssaultForecast({ ...input, samples: 24, seed: 7 })
    expect(second).toEqual(first)
  })

  it('defaults to the standard sample budget', () => {
    const input = sampleInput()
    const forecast = buildAssaultForecast({ ...input, samples: 12, seed: 1 })
    expect(forecast.samples).toBe(12)
    expect(ASSAULT_FORECAST_SAMPLES).toBe(500)
  })
})