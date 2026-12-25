import {
  dayEntryPosition,
  parseDay,
  tokyoDay,
  type DayReport,
  type Entry,
  type Event,
} from '../../model'
import { eventColor } from '../presentation'

const timeFormat = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const operationTime = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})
const operationNames = { start: '開始', stop: '終了', edit: '時刻編集' }
const formatTime = (value: string | null) => (value ? operationTime.format(Date.parse(value)) : '—')

const hours = Array.from({ length: 25 }, (_, hour) => String(hour).padStart(2, '0') + ':00')

export function Timeline({
  report,
  events,
  now,
  onEdit,
}: {
  report: DayReport
  events: Event[]
  now: number
  onEdit: (entry: Entry) => void
}) {
  const dayStart = parseDay(report.date)!
  const names = new Map(events.map((event) => [event.id, event.name]))
  const records = report.entries.map((entry) => {
    const name = names.get(entry.eventId) ?? 'イベント'
    const start = timeFormat.format(Date.parse(entry.visibleStartedAt))
    const end = entry.visibleEndedAt
      ? tokyoDay(Date.parse(entry.visibleEndedAt)) !== report.date
        ? '24:00'
        : timeFormat.format(Date.parse(entry.visibleEndedAt))
      : '計測中'
    return { entry, name, range: start + ' – ' + end }
  })

  return (
    <section className="panel" aria-label="タイムライン">
      <h2>タイムライン</h2>
      {records.length === 0 && <p className="muted">この日の記録はありません。</p>}
      {records.length > 0 && (
        <details className="record-details">
          <summary>記録一覧</summary>
          <ul className="list-rows">
            {records.map(({ entry, name, range }) => (
              <li key={entry.id}>
                <div>
                  <strong className="event-name" style={eventColor(entry.eventId)}>
                    {name}
                  </strong>
                  <p className="time-range">{range}</p>
                  {entry.history?.length ? (
                    <ul className="muted">
                      {entry.history.map((change) => (
                        <li key={change.id}>
                          {formatTime(change.at)} {operationNames[change.action]} ·{' '}
                          {change.actor === 'mcp'
                            ? 'AI（MCP · ' + change.clientId?.slice(-8) + '）'
                            : '本人'}
                          {change.action === 'edit' && (
                            <p>
                              {formatTime(change.previousStartedAt)} –{' '}
                              {formatTime(change.previousEndedAt)} → {formatTime(change.startedAt)}{' '}
                              – {formatTime(change.endedAt)}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
                {entry.endedAt && (
                  <button
                    className="quiet"
                    aria-label={name + '　' + range + 'の記録を編集'}
                    onClick={() => onEdit(entry)}
                  >
                    編集
                  </button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="timeline">
        {hours.map((hour, index) => (
          <div
            key={hour}
            className="timeline-hour"
            style={{ top: (index / 24) * 100 + '%' }}
            aria-hidden="true"
          >
            <span>{hour}</span>
          </div>
        ))}
        <div className="timeline-records">
          {records.map(({ entry, name, range }) => {
            const { top, height } = dayEntryPosition(entry, dayStart, now)
            const style = { ...eventColor(entry.eventId), top: top + '%', height: height + '%' }
            const title = name + '　' + range
            const content = (
              <>
                <strong>
                  {name}
                  {entry.history?.some((change) => change.actor === 'mcp') ? ' · AI' : ''}
                </strong>
                <span>{range}</span>
              </>
            )
            return entry.endedAt ? (
              <button
                key={entry.id}
                className="timeline-record event-surface"
                style={style}
                title={title}
                aria-label={title + 'の記録を編集'}
                onClick={() => onEdit(entry)}
              >
                {content}
              </button>
            ) : (
              <div
                key={entry.id}
                className="timeline-record event-surface"
                style={style}
                title={title}
              >
                {content}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
