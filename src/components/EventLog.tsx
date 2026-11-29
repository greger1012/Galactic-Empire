import { useMemo, useState } from 'react'
import {
  EVENT_LOG_FILTERS,
  filterGameEvents,
  getEventLogFilterLabel,
  type EventLogFilter,
} from '../game/eventLogFilters'
import { LORE } from '../game/lore'
import type { GameEvent } from '../game/types'
import { useGameStore } from '../store/gameStore'

export function EventLog() {
  const events = useGameStore((s) => s.events)
  const [filter, setFilter] = useState<EventLogFilter>('all')

  const visible = useMemo(() => filterGameEvents(events, filter), [events, filter])

  return (
    <section className="panel event-log" data-tutorial-id="event-log">
      <div className="event-log-header">
        <h2>{LORE.chronicleTitle}</h2>
        <div className="event-log-filters" role="tablist" aria-label="Filter chronicle entries">
          {EVENT_LOG_FILTERS.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={filter === key}
              className={`btn btn-ghost btn-compact event-log-filter${filter === key ? ' active' : ''}`}
              onClick={() => setFilter(key)}
            >
              {getEventLogFilterLabel(key)}
            </button>
          ))}
        </div>
      </div>

      <div className="events">
        {visible.length === 0 ? (
          <p className="event-log-empty">No entries in this category yet.</p>
        ) : (
          visible.map((event: GameEvent) => (
            <div key={event.id} className={`event event-${event.type}`}>
              <span className="event-message">{event.message}</span>
            </div>
          ))
        )}
      </div>
    </section>
  )
}