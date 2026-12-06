import { describe, expect, it } from 'vitest'
import { createInitialState } from './initialState'
import {
  LEDGER_HISTORY_MAX_SAMPLES,
  buildSparklinePoints,
  computeAveragePlayerContentment,
  createEmptyLedgerHistory,
  ledgerHistoryResourceSeries,
  normalizeLedgerHistory,
  recordLedgerHistorySample,
  summarizeHistoryWindow,
} from './ledgerHistory'
import { mergePersistedSave, SAVE_FILE_VERSION, buildMandateSaveFile } from './saveFile'
import { makeResources } from './testFixtures'

describe('ledger history ring buffer', () => {
  it('starts empty and records samples in order', () => {
    let history = createEmptyLedgerHistory()
    for (let cycle = 1; cycle <= 3; cycle++) {
      history = recordLedgerHistorySample(history, {
        resources: makeResources({ minerals: cycle * 10 }),
        planets: createInitialState().planets,
        warWeariness: cycle,
      })
    }
    expect(history.samples).toHaveLength(3)
    expect(history.samples[0].stockpile.minerals).toBe(10)
    expect(history.samples[2].stockpile.minerals).toBe(30)
    expect(ledgerHistoryResourceSeries(history, 'minerals')).toEqual([10, 20, 30])
  })

  it(`drops oldest samples beyond ${LEDGER_HISTORY_MAX_SAMPLES}`, () => {
    let history = createEmptyLedgerHistory()
    for (let cycle = 1; cycle <= LEDGER_HISTORY_MAX_SAMPLES + 5; cycle++) {
      history = recordLedgerHistorySample(history, {
        resources: makeResources({ credits: cycle }),
        planets: createInitialState().planets,
      })
    }
    expect(history.samples).toHaveLength(LEDGER_HISTORY_MAX_SAMPLES)
    expect(history.samples[0].stockpile.credits).toBe(6)
    expect(history.samples.at(-1)?.stockpile.credits).toBe(35)
  })

  it('samples average player contentment after cycle inputs', () => {
    const planets = createInitialState().planets.map((planet) =>
      planet.owner === 'player' ? { ...planet, contentment: 80 } : planet
    )
    const history = recordLedgerHistorySample(createEmptyLedgerHistory(), {
      resources: createInitialState().resources,
      planets,
      warWeariness: 12,
    })
    expect(history.samples[0].averageContentment).toBe(computeAveragePlayerContentment(planets))
    expect(history.samples[0].warWeariness).toBe(12)
  })
})

describe('ledger history sparkline helpers', () => {
  it('summarizes latest value and window change', () => {
    expect(summarizeHistoryWindow([]).hasData).toBe(false)
    expect(summarizeHistoryWindow([5, 8, 7])).toEqual({
      latest: 7,
      change: 2,
      hasData: true,
    })
  })

  it('builds normalized sparkline points', () => {
    const points = buildSparklinePoints([0, 10], 100, 20, 0)
    expect(points[0].y).toBeGreaterThan(points[1].y)
    expect(points[0].x).toBe(0)
    expect(points[1].x).toBe(100)
  })
})

describe('ledger history save migration', () => {
  it('defaults missing history when loading older saves', () => {
    const merged = mergePersistedSave({ tickCount: 4 } as never, createInitialState())
    expect(merged.ledgerHistory).toEqual(createEmptyLedgerHistory())
  })

  it('normalizes malformed history payloads to empty', () => {
    expect(normalizeLedgerHistory({ samples: [{ nope: true }] })).toEqual(createEmptyLedgerHistory())
  })

  it('round-trips history at save version 7', () => {
    let history = createEmptyLedgerHistory()
    history = recordLedgerHistorySample(history, {
      resources: makeResources({ food: 42 }),
      planets: createInitialState().planets,
      warWeariness: 3,
    })
    const state = { ...createInitialState(), ledgerHistory: history, tickCount: 9 }
    const file = buildMandateSaveFile(state)
    expect(file.version).toBe(SAVE_FILE_VERSION)
    const merged = mergePersistedSave(file.state, createInitialState())
    expect(merged.ledgerHistory).toEqual(history)
  })
})