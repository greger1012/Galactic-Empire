import { describe, expect, it } from 'vitest'
import {
  EVENT_LOG_FILTERS,
  classifyGameEvent,
  countGameEventsByFilter,
  filterGameEvents,
  getEventLogFilterLabel,
} from './eventLogFilters'
import type { GameEvent } from './types'

function event(id: string, message: string, type: GameEvent['type'] = 'info'): GameEvent {
  return { id, timestamp: 0, type, message }
}

const events: GameEvent[] = [
  event('combat-1', 'Orbital assault repulsed above Kharon.', 'danger'),
  event('carto-1', 'Hyperlane charted to Vel Ossian.', 'success'),
  event('rivals-1', 'Kryll embargo tightens on the rim.', 'warning'),
  event('combat-2', 'Pacification complete on Tessaly.', 'success'),
  event('empire-1', 'Breakthrough: Fusion Lattice.', 'success'),
]

describe('event log topic filters', () => {
  it('lists All first, then each topic', () => {
    expect(EVENT_LOG_FILTERS).toEqual(['all', 'combat', 'cartography', 'rivals', 'empire'])
    expect(EVENT_LOG_FILTERS.map(getEventLogFilterLabel)).toEqual([
      'All',
      'Combat',
      'Cartography',
      'Rivals',
      'Empire',
    ])
  })

  it('classifies messages by topic, with combat taking precedence', () => {
    expect(classifyGameEvent('Orbital assault repulsed above Kharon.')).toBe('combat')
    expect(classifyGameEvent('Hyperlane charted to Vel Ossian.')).toBe('cartography')
    expect(classifyGameEvent('Kryll embargo tightens on the rim.')).toBe('rivals')
    expect(classifyGameEvent('Kryll legions repulsed at the gate.')).toBe('combat')
  })

  it('puts unknown or odd messages in Empire', () => {
    expect(classifyGameEvent('Breakthrough: Fusion Lattice.')).toBe('empire')
    expect(classifyGameEvent('Import failed: File is not valid JSON.')).toBe('empire')
    expect(classifyGameEvent('')).toBe('empire')
    expect(classifyGameEvent('???')).toBe('empire')
  })

  it('returns every entry for All', () => {
    expect(filterGameEvents(events, 'all')).toBe(events)
  })

  it('keeps only entries of the chosen topic, in order', () => {
    expect(filterGameEvents(events, 'combat').map((e) => e.id)).toEqual(['combat-1', 'combat-2'])
    expect(filterGameEvents(events, 'rivals').map((e) => e.id)).toEqual(['rivals-1'])
  })

  it('returns an empty list when no entry matches', () => {
    expect(filterGameEvents([events[4]], 'cartography')).toEqual([])
    expect(filterGameEvents([], 'combat')).toEqual([])
  })

  it('counts entries per topic with All as the total', () => {
    expect(countGameEventsByFilter(events)).toEqual({
      all: 5,
      combat: 2,
      cartography: 1,
      rivals: 1,
      empire: 1,
    })
  })

  it('counts odd messages under Empire', () => {
    expect(countGameEventsByFilter([event('a', ''), event('b', '???')])).toEqual({
      all: 2,
      combat: 0,
      cartography: 0,
      rivals: 0,
      empire: 2,
    })
  })

  it('counts zero for every filter on an empty log', () => {
    expect(countGameEventsByFilter([])).toEqual({
      all: 0,
      combat: 0,
      cartography: 0,
      rivals: 0,
      empire: 0,
    })
  })
})
