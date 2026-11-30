import { describe, it } from 'vitest'
import { runLateGameBenchmark } from '../src/game/lateGameBenchmark'

describe('late-game benchmark', () => {
  it('prints median timings', () => {
    const report = runLateGameBenchmark()
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`)
    expect(report.advanceTickMs.median).toBeGreaterThan(0)
  })
})