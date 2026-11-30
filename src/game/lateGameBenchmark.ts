import { createEvent } from './engine'
import { buildEconomyLedger } from './economyLedger'
import { getTechModifiers } from './research'
import {
  buildLateGameBenchmarkPlanets,
  makeMinimalGameState,
  makeResources,
} from './testFixtures'
import {
  buildPlanetAlertIndex,
  countPlanetsWithAlerts,
  getMostUrgentPlanetId,
} from './planetAlerts'
import { computeLoanOffer, createActiveLoan } from './treasuryLoans'
import { DEFAULT_IMPERIAL_EDICT } from './edicts'
import { buildStockpileForecast } from './stockpileForecast'
import type { GameState } from './types'
import { useBattleStore } from '../store/battleStore'
import { useGameStore } from '../store/gameStore'

const BENCHMARK_CYCLES = 200

export function buildLateGameBenchmarkState(): GameState {
  const planets = buildLateGameBenchmarkPlanets()
  const loan = createActiveLoan(computeLoanOffer(500))

  const events = Array.from({ length: 48 }, (_, index) =>
    createEvent(
      index % 4 === 0 ? 'warning' : 'info',
      `Archive chronicle line ${index + 1} — border traffic and tithe receipts.`
    )
  )

  return makeMinimalGameState({
    planets,
    resources: makeResources({
      minerals: 28_000,
      energy: 22_000,
      food: 18_000,
      credits: 9_500,
      alloys: 1_200,
    }),
    treasuryLoan: loan,
    tickCount: 340,
    imperialEdict: 'war-economy',
    titheRate: 'heavy',
    research: { researched: ['deepStrata', 'voidLogistics', 'alloyMetallurgy'], current: 'orbitalDoctrine', progress: 12 },
    shipyardBuild: {
      current: {
        shipType: 'destroyer',
        paidCost: makeResources({ minerals: 120, energy: 80, food: 0, credits: 40, alloys: 30 }),
        cyclesRemaining: 4,
        totalCycles: 8,
      },
      queue: [
        {
          id: 'yard-order-1',
          shipType: 'frigate',
          paidCost: makeResources({ minerals: 60, energy: 40, food: 0, credits: 20, alloys: 0 }),
        },
        {
          id: 'yard-order-2',
          shipType: 'carrier',
          paidCost: makeResources({ minerals: 200, energy: 120, food: 0, credits: 80, alloys: 50 }),
        },
      ],
      pendingStart: null,
    },
    fleet: { scout: 6, frigate: 12, destroyer: 4, carrier: 2, battleship: 1 },
    events,
  })
}

/** Fixed initial layout for the determinism regression (same simulation seed every run). */
export function buildLateGameDeterminismState(): GameState {
  return {
    ...buildLateGameBenchmarkState(),
    tickCount: 0,
    events: [
      {
        id: 'evt-determinism-0',
        timestamp: 1_700_000_000_000,
        type: 'info',
        message: 'Determinism harness initialized.',
      },
    ],
    tradePriceIndices: {
      minerals: 1.05,
      energy: 0.92,
      food: 1.12,
      alloys: 0.88,
    },
    edictCooldownCycles: 0,
    foundryInputShortage: false,
    treasuryLoanLockoutCycles: 0,
    treasuryDefaultContentmentCycles: 0,
  }
}

export interface LateGameBenchmarkReport {
  cycles: number
  advanceTickMs: { median: number; runs: number }
  economyLedgerMs: { median: number; runs: number }
  stockpileForecastMs: { median: number; runs: number }
  planetAlertsMs: { median: number; runs: number }
}

function median(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1]! + sorted[mid]!) / 2
  }
  return sorted[mid]!
}

function timeRuns(runs: number, fn: () => void): number {
  const samples: number[] = []
  for (let i = 0; i < runs; i++) {
    const start = performance.now()
    fn()
    samples.push(performance.now() - start)
  }
  return median(samples)
}

/** Measures hot paths with repeated medians (not included in default unit tests). */
export function runLateGameBenchmark(runs = 15): LateGameBenchmarkReport {
  const state = buildLateGameBenchmarkState()
  const mods = getTechModifiers(state.research.researched)
  const imperialEdict = state.imperialEdict ?? DEFAULT_IMPERIAL_EDICT

  const resetTickState = () => {
    useBattleStore.getState().endBattle()
    useGameStore.setState({ ...structuredClone(state), paused: false })
  }
  const advanceTickSamples: number[] = []
  for (let i = 0; i < runs; i++) {
    resetTickState()
    const start = performance.now()
    useGameStore.getState().advanceTick()
    advanceTickSamples.push(performance.now() - start)
  }
  const advanceTickMs = median(advanceTickSamples)

  const economyLedgerMs = timeRuns(runs, () => {
    buildEconomyLedger(
      state.planets,
      mods,
      state.titheRate,
      imperialEdict,
      state.resources,
      state.treasuryLoan
    )
  })

  const stockpileForecastMs = timeRuns(runs, () => {
    buildStockpileForecast({
      planets: state.planets,
      stockpile: state.resources,
      treasuryLoan: state.treasuryLoan,
      mods,
      titheRate: state.titheRate,
      imperialEdict,
    })
  })

  const planetAlertsMs = timeRuns(runs, () => {
    const alertIndex = buildPlanetAlertIndex(state.planets)
    countPlanetsWithAlerts(state.planets)
    getMostUrgentPlanetId(state.planets)
    for (const planet of state.planets) {
      void alertIndex.get(planet.id)
    }
  })

  return {
    cycles: BENCHMARK_CYCLES,
    advanceTickMs: { median: advanceTickMs, runs: advanceTickSamples.length },
    economyLedgerMs: { median: economyLedgerMs, runs },
    stockpileForecastMs: { median: stockpileForecastMs, runs },
    planetAlertsMs: { median: planetAlertsMs, runs },
  }
}