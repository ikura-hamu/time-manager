import { useState, type FormEvent } from 'react'
import type { DayReport, Entry, Event } from '../../model'
import { eventColor, formatDuration } from '../presentation'
import { Loading } from '../ui'
import './timer.css'

type TimerScreenProps = {
  visible: boolean
  now: number
  dayReport?: DayReport
  events?: Event[]
  active: Entry | null
  busy: boolean
  onStart: (eventId: string) => void
  onStop: (entryId: string) => void
  onAdd: (name: string) => Promise<boolean>
  onSaveOrder: (order: Event[]) => Promise<'saved' | 'events-changed' | 'failed'>
}

export function TimerScreen({
  visible,
  now,
  dayReport,
  events,
  active,
  busy,
  onStart,
  onStop,
  onAdd,
  onSaveOrder,
}: TimerScreenProps) {
  // Keep the draft while the user checks another tab.
  const [order, setOrder] = useState<Event[]>()
  if (!visible) return null

  const visibleEvents = order ?? events
  const totals = new Map(dayReport?.totals.map((item) => [item.eventId, item.durationMs]))
  const runningToday = dayReport?.entries.find((entry) => entry.endedAt === null)
  const runningMs = runningToday ? Math.max(0, now - Date.parse(runningToday.visibleStartedAt)) : 0
  const activeName = events?.find((event) => event.id === active?.eventId)?.name

  function moveEvent(index: number, offset: number) {
    setOrder((current) => {
      const nextIndex = index + offset
      if (!current || nextIndex < 0 || nextIndex >= current.length) return current
      const next = [...current]
      const [event] = next.splice(index, 1)
      next.splice(nextIndex, 0, event)
      return next
    })
  }

  async function saveOrder(draft: Event[]) {
    const result = await onSaveOrder(draft)
    if (result !== 'failed') setOrder(undefined)
  }

  async function addEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const name = String(new FormData(form).get('name'))
    if (await onAdd(name)) form.reset()
  }

  return (
    <>
      <section className="timer" aria-label="計測">
        <div>
          {active ? (
            <p className="event-name" style={eventColor(active.eventId)}>
              {activeName}
            </p>
          ) : (
            <p>経過時間</p>
          )}
          <div className="clock" aria-label="経過時間">
            {formatDuration(active ? now - Date.parse(active.startedAt) : 0, true)}
          </div>
        </div>
        {active && (
          <button
            className="stop"
            aria-label={activeName + 'の計測を終了'}
            disabled={busy}
            onClick={() => onStop(active.id)}
          >
            ■ 終了
          </button>
        )}
      </section>
      <section className="panel">
        <div className="event-list-header">
          {events && events.length > 1 && !order && (
            <button
              className="quiet arrange-button"
              disabled={busy}
              onClick={() => setOrder(events)}
            >
              並べ替え
            </button>
          )}
        </div>
        {!events && <Loading />}
        {events?.length === 0 && <p className="muted">最初のイベントを追加してください。</p>}
        {visibleEvents && (
          <ul className="events list-rows">
            {visibleEvents.map((event, index) => {
              const recorded = totals.get(event.id) ?? 0
              const total = recorded + (runningToday?.eventId === event.id ? runningMs : 0)
              return (
                <li key={event.id} style={eventColor(event.id)}>
                  <div className="event-with-total">
                    <strong className="event-name">{event.name}</strong>
                    <span
                      className="event-total"
                      aria-label={dayReport ? undefined : '今日の合計を取得中'}
                    >
                      {dayReport ? (total > 0 ? formatDuration(total) : '0分') : '—'}
                    </span>
                  </div>
                  {order ? (
                    <div className="actions order-actions">
                      <button
                        className="quiet"
                        disabled={busy || index === 0}
                        aria-label={event.name + 'を上へ移動'}
                        onClick={() => moveEvent(index, -1)}
                      >
                        ↑
                      </button>
                      <button
                        className="quiet"
                        disabled={busy || index === order.length - 1}
                        aria-label={event.name + 'を下へ移動'}
                        onClick={() => moveEvent(index, 1)}
                      >
                        ↓
                      </button>
                    </div>
                  ) : active?.eventId === event.id ? (
                    <span className="running">計測中</span>
                  ) : (
                    <button
                      className="start event-surface"
                      disabled={busy || !!active}
                      aria-label={event.name + 'の計測を開始'}
                      onClick={() => onStart(event.id)}
                    >
                      ▶ 開始
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        {order ? (
          <div className="actions order-footer">
            <button className="quiet" disabled={busy} onClick={() => setOrder(undefined)}>
              キャンセル
            </button>
            <button className="primary" disabled={busy} onClick={() => void saveOrder(order)}>
              並び順を保存
            </button>
          </div>
        ) : (
          <form className="add-event" onSubmit={(event) => void addEvent(event)}>
            <input
              name="name"
              aria-label="イベント名"
              placeholder="例　研究、勉強"
              required
              maxLength={80}
            />
            <button className="primary" disabled={busy || !events}>
              追加
            </button>
          </form>
        )}
      </section>
    </>
  )
}
