import type { GameEvent } from './types'

export type EventLogFilter = 'all' | 'combat' | 'cartography' | 'rivals' | 'empire'

const FILTER_LABELS: Record<EventLogFilter, string> = {
  all: 'All',
  combat: 'Combat',
  cartography: 'Cartography',
  rivals: 'Rivals',
  empire: 'Empire',
}

export function getEventLogFilterLabel(filter: EventLogFilter): string {
  return FILTER_LABELS[filter]
}

export const EVENT_LOG_FILTERS: EventLogFilter[] = [
  'all',
  'combat',
  'cartography',
  'rivals',
  'empire',
]

export function classifyGameEvent(message: string): Exclude<EventLogFilter, 'all'> {
  const text = message.toLowerCase()

  if (
    /orbital|mandate secured|mandate broken|assault|apex|legions?|void victory|repulsed|annihilated|pacification|stabiliz|aegis erosion|ground|tactical/i.test(
      text
    )
  ) {
    return 'combat'
  }

  if (
    /hyperlane|cartograph|charted|stellar|void frontier|frontier wave|neighbor.*star|imperial cartograph|survey|procedural/i.test(
      text
    )
  ) {
    return 'cartography'
  }

  if (
    /kryll|vexar|zynthian|pirate|reprisal|embargo|void-raiders|muster|reinforce.*aegis|rival|merchants enforce/i.test(
      text
    )
  ) {
    return 'rivals'
  }

  return 'empire'
}

export function filterGameEvents(events: GameEvent[], filter: EventLogFilter): GameEvent[] {
  if (filter === 'all') return events
  return events.filter((e) => classifyGameEvent(e.message) === filter)
}

export function countGameEventsByFilter(events: GameEvent[]): Record<EventLogFilter, number> {
  const counts = Object.fromEntries(EVENT_LOG_FILTERS.map((f) => [f, 0])) as Record<EventLogFilter, number>
  counts.all = events.length
  for (const event of events) {
    counts[classifyGameEvent(event.message)] += 1
  }
  return counts
}