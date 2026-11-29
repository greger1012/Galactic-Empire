import { describe, expect, it } from 'vitest'
import { formatRelativeSavedTime } from './relativeSavedTime'

const BASE = 1_700_000_000_000

describe('formatRelativeSavedTime', () => {
  it('shows just now within the first minute', () => {
    expect(formatRelativeSavedTime(BASE, BASE)).toBe('Saved just now')
    expect(formatRelativeSavedTime(BASE, BASE + 30_000)).toBe('Saved just now')
    expect(formatRelativeSavedTime(BASE, BASE + 59_000)).toBe('Saved just now')
  })

  it('shows minute buckets', () => {
    expect(formatRelativeSavedTime(BASE, BASE + 60_000)).toBe('Saved 1 min ago')
    expect(formatRelativeSavedTime(BASE, BASE + 90_000)).toBe('Saved 1 min ago')
    expect(formatRelativeSavedTime(BASE, BASE + 180_000)).toBe('Saved 3 min ago')
  })

  it('shows hour buckets', () => {
    expect(formatRelativeSavedTime(BASE, BASE + 3_600_000)).toBe('Saved 1 hr ago')
    expect(formatRelativeSavedTime(BASE, BASE + 7_200_000)).toBe('Saved 2 hr ago')
  })
})