import type { EventTotal } from '../../model'
import { eventColor, formatDuration } from '../presentation'

export function Totals({ totals }: { totals: EventTotal[] }) {
  return (
    <section className="panel" aria-label="イベント別合計">
      <h2>イベント別合計</h2>
      {totals.length === 0 ? (
        <p className="muted">終了済みの記録はありません。</p>
      ) : (
        <ul className="totals list-rows">
          {totals.map((item) => (
            <li key={item.eventId}>
              <span className="event-name" style={eventColor(item.eventId)}>
                {item.eventName}
              </span>
              <strong>{formatDuration(item.durationMs)}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
