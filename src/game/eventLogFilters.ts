import type { GameEvent } from './types'

export type GameEventType = GameEvent['type']
export type EventLogFilter = 'all' | GameEventType

const EVENT_TYPE_LABELS: Record<GameEventType, string> = {
  info: 'Info',
  success: 'Success',
  warning: 'Warning',
  danger: 'Danger',
}

export const EVENT_TYPES = Object.keys(EVENT_TYPE_LABELS) as GameEventType[]

export const EVENT_LOG_FILTERS: EventLogFilter[] = ['all', ...EVENT_TYPES]

export function getEventLogFilterLabel(filter: EventLogFilter): string {
  return filter === 'all' ? 'All' : EVENT_TYPE_LABELS[filter]
}

export function filterGameEvents(events: GameEvent[], filter: EventLogFilter): GameEvent[] {
  if (filter === 'all') return events
  return events.filter((e) => e.type === filter)
}

export function countGameEventsByFilter(events: GameEvent[]): Record<EventLogFilter, number> {
  const counts = Object.fromEntries(EVENT_LOG_FILTERS.map((f) => [f, 0])) as Record<EventLogFilter, number>
  counts.all = events.length
  for (const event of events) {
    if (Object.hasOwn(EVENT_TYPE_LABELS, event.type)) counts[event.type] += 1
  }
  return counts
}
