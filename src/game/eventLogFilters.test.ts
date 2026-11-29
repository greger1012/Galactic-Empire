import { describe, expect, it } from 'vitest'
import {
  EVENT_LOG_FILTERS,
  countGameEventsByFilter,
  filterGameEvents,
  getEventLogFilterLabel,
} from './eventLogFilters'
import type { GameEvent } from './types'

function event(id: string, type: GameEvent['type']): GameEvent {
  return { id, timestamp: 0, type, message: `${type} ${id}` }
}

const events: GameEvent[] = [
  event('a', 'warning'),
  event('b', 'success'),
  event('c', 'warning'),
  event('d', 'info'),
]

describe('event log filters', () => {
  it('lists All first, then every event type', () => {
    expect(EVENT_LOG_FILTERS).toEqual(['all', 'info', 'success', 'warning', 'danger'])
    expect(EVENT_LOG_FILTERS.map(getEventLogFilterLabel)).toEqual([
      'All',
      'Info',
      'Success',
      'Warning',
      'Danger',
    ])
  })

  it('returns every entry for All', () => {
    expect(filterGameEvents(events, 'all')).toBe(events)
  })

  it('keeps only entries of the chosen type, in order', () => {
    expect(filterGameEvents(events, 'warning').map((e) => e.id)).toEqual(['a', 'c'])
    expect(filterGameEvents(events, 'info').map((e) => e.id)).toEqual(['d'])
  })

  it('returns an empty list when no entry matches', () => {
    expect(filterGameEvents(events, 'danger')).toEqual([])
    expect(filterGameEvents([], 'success')).toEqual([])
  })

  it('counts entries per type with All as the total', () => {
    expect(countGameEventsByFilter(events)).toEqual({
      all: 4,
      info: 1,
      success: 1,
      warning: 2,
      danger: 0,
    })
  })

  it('ignores unknown types from older saves when counting per type', () => {
    const odd = { ...event('x', 'info'), type: 'constructor' } as unknown as GameEvent
    expect(countGameEventsByFilter([odd, event('y', 'danger')])).toEqual({
      all: 2,
      info: 0,
      success: 0,
      warning: 0,
      danger: 1,
    })
  })

  it('counts zero for every filter on an empty log', () => {
    expect(countGameEventsByFilter([])).toEqual({ all: 0, info: 0, success: 0, warning: 0, danger: 0 })
  })
})
