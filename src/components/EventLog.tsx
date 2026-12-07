import { useMemo, useState } from 'react'
import {
  EVENT_LOG_FILTERS,
  countGameEventsByFilter,
  filterGameEvents,
  getEventLogFilterLabel,
  type EventLogFilter,
} from '../game/eventLogFilters'
import { LORE } from '../game/lore'
import type { GameEvent } from '../game/types'
import { useGameStore } from '../store/gameStore'
import { useKeyboardShortcuts } from './KeyboardShortcutsProvider'

export function EventLog() {
  const events = useGameStore((s) => s.events)
  const { openBattleReports } = useKeyboardShortcuts()
  const [filter, setFilter] = useState<EventLogFilter>('all')

  const visible = useMemo(() => filterGameEvents(events, filter), [events, filter])
  const counts = useMemo(() => countGameEventsByFilter(events), [events])

  return (
    <section className="panel event-log" data-tutorial-id="event-log">
      <div className="event-log-header">
        <h2>{LORE.chronicleTitle}</h2>
        <div className="event-log-filters" role="group" aria-label="Filter chronicle entries">
          {EVENT_LOG_FILTERS.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              className={`btn btn-ghost btn-compact event-log-filter${filter === key ? ' active' : ''}`}
              onClick={() => setFilter(key === filter && key !== 'all' ? 'all' : key)}
            >
              {getEventLogFilterLabel(key)}{' '}
              <span className="event-log-filter-count">{counts[key]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="events" aria-live="polite" aria-relevant="additions">
        {visible.length === 0 ? (
          <p className="event-log-empty">No entries of this kind yet.</p>
        ) : (
          visible.map((event: GameEvent) => (
            <div key={event.id} className={`event event-${event.type}`}>
              <span className="event-message">{event.message}</span>
              {event.battleReportId && (
                <button
                  type="button"
                  className="btn btn-ghost btn-compact event-battle-report-link"
                  data-testid={`event-battle-report-${event.battleReportId}`}
                  onClick={() => openBattleReports(event.battleReportId)}
                >
                  View battle report
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  )
}
