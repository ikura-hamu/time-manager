/// <reference types="vite/client" />
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { auth } from 'void/client'
import {
  readTokyoInput,
  shiftDay,
  tokyoDay,
  tokyoInput,
  weekStart,
  type DayReport,
  type Entry,
  type Event,
  type EventTotal,
  type WeekReport,
} from './model'
import './style.css'

type Tab = 'today' | 'day' | 'week'
const tabs: { id: Tab; name: string }[] = [
  { id: 'today', name: '今日' },
  { id: 'day', name: '日別' },
  { id: 'week', name: '週別' },
]
const timeFormat = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const dayFormat = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo',
  month: 'long',
  day: 'numeric',
  weekday: 'short',
})

function label(date: string) {
  return dayFormat.format(new Date(date + 'T00:00:00+09:00'))
}

function duration(ms: number, seconds = false) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor(total / 60) % 60
  if (seconds)
    return [hours, minutes, total % 60].map((part) => String(part).padStart(2, '0')).join(':')
  if (total < 60) return total ? total + '秒' : '1秒未満'
  return hours ? hours + '時間 ' + minutes + '分' : minutes + '分'
}

class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

async function api<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const response = await fetch('/api' + path, {
    method,
    cache: 'no-store',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const result = (await response.json().catch(() => null)) as
    | (T & { error?: { message?: string } })
    | null
  if (!response.ok)
    throw new ApiError(response.status, result?.error?.message ?? '通信に失敗しました。')
  if (result === null) throw new Error('サーバーの応答を読み込めませんでした。')
  return result
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : '通信に失敗しました。'
}

function SignIn({ onSuccess }: { onSuccess: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const result = await auth.signIn.email({
        email: String(fields.get('email')).trim(),
        password: String(fields.get('password')),
      })
      if (result.error) {
        setError(
          result.error.status === 429
            ? 'しばらく待ってからお試しください。'
            : 'ログインできませんでした。入力内容を確認してください。',
        )
      } else onSuccess()
    } catch {
      setError('通信に失敗しました。もう一度お試しください。')
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="login-wrap">
      <form className="panel login" onSubmit={submit}>
        <div className="brand">
          <span className="logo" aria-hidden="true" /> Time Manager
        </div>
        <h1>ログイン</h1>
        <label>
          メールアドレス
          <input type="email" name="email" autoComplete="username" required />
        </label>
        <label>
          パスワード
          <input type="password" name="password" autoComplete="current-password" required />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          {busy ? 'ログイン中…' : 'ログイン'}
        </button>
      </form>
    </main>
  )
}

function Totals({ totals }: { totals: EventTotal[] }) {
  return (
    <section className="panel" aria-label="イベント別合計">
      <h2>イベント別合計</h2>
      {totals.length === 0 ? (
        <p className="muted">終了済みの記録はありません。</p>
      ) : (
        <ul className="totals">
          {totals.map((item) => (
            <li key={item.eventId}>
              <span>{item.eventName}</span>
              <strong>{duration(item.durationMs)}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Editor({
  entry,
  onClose,
  onSave,
}: {
  entry: Entry
  onClose: () => void
  onSave: (startedAt: string, endedAt: string) => Promise<void>
}) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const start = readTokyoInput(String(values.get('start')))
    const end = readTokyoInput(String(values.get('end')))
    if (!start || !end || Date.parse(start) >= Date.parse(end)) {
      setError('終了日時を開始日時より後にしてください。')
      return
    }
    setBusy(true)
    setError('')
    try {
      await onSave(start, end)
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="panel editor" onSubmit={submit}>
      <h2>記録を編集</h2>
      <p className="muted">日本時間</p>
      <label>
        開始日時
        <input
          autoFocus
          name="start"
          type="datetime-local"
          step="0.001"
          defaultValue={tokyoInput(entry.startedAt)}
          required
        />
      </label>
      <label>
        終了日時
        <input
          name="end"
          type="datetime-local"
          step="0.001"
          defaultValue={tokyoInput(entry.endedAt!)}
          required
        />
      </label>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="actions">
        <button type="button" className="quiet" onClick={onClose} disabled={busy}>
          キャンセル
        </button>
        <button className="primary" disabled={busy}>
          {busy ? '保存中…' : '保存'}
        </button>
      </div>
    </form>
  )
}

function Dashboard({ onSignOut }: { onSignOut: () => void }) {
  const [tab, setTab] = useState<Tab>('today')
  const [date, setDate] = useState(tokyoDay())
  const [model, setModel] = useState<{ events: Event[]; active: Entry | null }>()
  const [daily, setDaily] = useState<DayReport>()
  const [weekly, setWeekly] = useState<WeekReport>()
  const [editing, setEditing] = useState<Entry>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [version, setVersion] = useState(0)
  const [now, setNow] = useState(Date.now())
  const shownDate = tab === 'today' ? tokyoDay(now) : date
  const shownWeek = weekStart(shownDate)

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    const refresh = () => {
      if (document.visibilityState === 'visible') setVersion((n) => n + 1)
    }
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    async function refresh() {
      try {
        const [events, active, report] = await Promise.all([
          api<{ events: Event[] }>('/events'),
          api<{ entry: Entry | null }>('/entries/active'),
          tab === 'week'
            ? api<WeekReport>('/reports/week?date=' + shownWeek)
            : api<DayReport>('/reports/day?date=' + shownDate),
        ])
        if (cancelled) return
        setModel({ events: events.events, active: active.entry })
        if ('entries' in report) setDaily(report)
        else setWeekly(report)
      } catch (failure) {
        if (cancelled) return
        if (failure instanceof ApiError && failure.status === 401) onSignOut()
        else setError(errorMessage(failure))
      }
    }
    void refresh()
    return () => {
      cancelled = true
    }
  }, [tab, shownDate, shownWeek, version, onSignOut])

  async function change(action: () => Promise<unknown>) {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) onSignOut()
      else setError(errorMessage(failure))
    } finally {
      setBusy(false)
      setVersion((n) => n + 1)
    }
  }

  function navigate(next: Tab) {
    if (next === 'today' || tab === 'today') setDate(tokyoDay())
    setEditing(undefined)
    setTab(next)
  }

  function move(days: number) {
    setEditing(undefined)
    setDate(shiftDay(shownDate, days))
  }

  const active = model?.active
  const activeName = model?.events.find((event) => event.id === active?.eventId)?.name
  const dayReport = daily?.date === shownDate ? daily : undefined
  const weekReport = weekly?.weekStart === shownWeek ? weekly : undefined

  let content: ReactNode
  if (tab === 'week') {
    content = weekReport ? (
      <Totals totals={weekReport.totals} />
    ) : (
      <p aria-live="polite" className="muted">
        読み込み中…
      </p>
    )
  } else {
    content = dayReport ? (
      <>
        <Totals totals={dayReport.totals} />
        <section className="panel" aria-label="タイムライン">
          <h2>タイムライン</h2>
          {dayReport.entries.length === 0 ? (
            <p className="muted">この日の記録はありません。</p>
          ) : (
            <ol className="timeline">
              {dayReport.entries.map((entry) => (
                <li key={entry.id}>
                  <div className="time-range">
                    {timeFormat.format(Date.parse(entry.visibleStartedAt))}
                    <span>–</span>
                    {entry.visibleEndedAt
                      ? tokyoDay(Date.parse(entry.visibleEndedAt)) !== shownDate
                        ? '24:00'
                        : timeFormat.format(Date.parse(entry.visibleEndedAt))
                      : '計測中'}
                  </div>
                  <strong>{model?.events.find((event) => event.id === entry.eventId)?.name}</strong>
                  {entry.endedAt && (
                    <button
                      className="quiet edit"
                      onClick={() => setEditing(entry)}
                      aria-label={
                        timeFormat.format(Date.parse(entry.visibleStartedAt)) + 'の記録を編集'
                      }
                    >
                      編集
                    </button>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>
        {editing && (
          <Editor
            key={editing.id}
            entry={editing}
            onClose={() => setEditing(undefined)}
            onSave={async (startedAt, endedAt) => {
              await api('/entries/' + editing.id, 'PATCH', { startedAt, endedAt })
              setEditing(undefined)
              setVersion((n) => n + 1)
            }}
          />
        )}
      </>
    ) : (
      <p aria-live="polite" className="muted">
        読み込み中…
      </p>
    )
  }

  return (
    <>
      <header className="top">
        <div className="frame top-inner">
          <div className="brand">
            <span className="logo" aria-hidden="true" /> Time Manager
          </div>
          <button
            className="quiet logout"
            onClick={() =>
              void change(async () => {
                const response = await auth.signOut()
                if (response.error) throw new Error('ログアウトできませんでした。')
                onSignOut()
              })
            }
            disabled={busy}
          >
            ログアウト
          </button>
        </div>
      </header>
      <main className="frame dashboard">
        <nav aria-label="表示切り替え">
          {tabs.map((choice) => (
            <button
              key={choice.id}
              className={tab === choice.id ? 'selected' : ''}
              aria-pressed={tab === choice.id}
              onClick={() => navigate(choice.id)}
            >
              {choice.name}
            </button>
          ))}
        </nav>
        <div className="heading">
          <div>
            <p className="date-label">日本時間</p>
            <h1>
              {tab === 'week'
                ? label(shownWeek) + ' 〜 ' + label(shiftDay(shownWeek, 6))
                : label(shownDate)}
            </h1>
          </div>
          {tab !== 'today' && (
            <div className="date-buttons">
              <button
                className="quiet"
                aria-label={tab === 'week' ? '前の週' : '前の日'}
                onClick={() => move(tab === 'week' ? -7 : -1)}
              >
                ‹
              </button>
              <button
                className="quiet"
                aria-label={tab === 'week' ? '次の週' : '次の日'}
                onClick={() => move(tab === 'week' ? 7 : 1)}
              >
                ›
              </button>
            </div>
          )}
        </div>
        {error && (
          <p className="error panel" role="alert">
            {error}{' '}
            <button
              className="quiet"
              onClick={() => {
                setError('')
                setVersion((n) => n + 1)
              }}
            >
              再読み込み
            </button>
          </p>
        )}
        {tab === 'today' && (
          <>
            <section className="timer" aria-label="計測">
              <div>
                <p>{active ? activeName : '経過時間'}</p>
                <div className="clock" aria-label="経過時間">
                  {duration(active ? now - Date.parse(active.startedAt) : 0, true)}
                </div>
              </div>
              {active && (
                <button
                  className="stop"
                  aria-label={activeName + 'の計測を終了'}
                  disabled={busy}
                  onClick={() =>
                    void change(async () => {
                      await api('/entries/' + active.id + '/stop', 'POST')
                      setModel((current) => current && { ...current, active: null })
                    })
                  }
                >
                  ■ 終了
                </button>
              )}
            </section>
            <section className="panel">
              <h2>イベント</h2>
              {model && model.events.length === 0 && (
                <p className="muted">最初のイベントを追加してください。</p>
              )}
              {model && (
                <ul className="events">
                  {model.events.map((event) => (
                    <li key={event.id}>
                      <strong>{event.name}</strong>
                      {active?.eventId === event.id ? (
                        <span className="running">計測中</span>
                      ) : (
                        <button
                          className="start"
                          disabled={busy || !!active}
                          aria-label={event.name + 'の計測を開始'}
                          onClick={() =>
                            void change(async () => {
                              const result = await api<{ entry: Entry }>('/entries/start', 'POST', {
                                eventId: event.id,
                              })
                              setModel((current) => current && { ...current, active: result.entry })
                            })
                          }
                        >
                          ▶ 開始
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <form
                className="add-event"
                onSubmit={(event) => {
                  event.preventDefault()
                  const form = event.currentTarget
                  const name = String(new FormData(form).get('name'))
                  void change(async () => {
                    await api('/events', 'POST', { name })
                    form.reset()
                  })
                }}
              >
                <input
                  name="name"
                  aria-label="イベント名"
                  placeholder="例　研究、勉強"
                  required
                  maxLength={80}
                />
                <button className="primary" disabled={busy || !model}>
                  追加
                </button>
              </form>
            </section>
          </>
        )}
        {content}
      </main>
    </>
  )
}

function App() {
  const [state, setState] = useState<'loading' | 'guest' | 'owner' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let cancelled = false
    api('/events')
      .then(() => {
        if (!cancelled) setState('owner')
      })
      .catch((failure) => {
        if (!cancelled)
          setState(
            failure instanceof ApiError && [401, 403].includes(failure.status) ? 'guest' : 'error',
          )
      })
    return () => {
      cancelled = true
    }
  }, [attempt])
  if (state === 'owner') return <Dashboard onSignOut={showGuest} />
  if (state === 'guest') return <SignIn onSuccess={() => setState('owner')} />
  return (
    <main className="login-wrap">
      <div className="panel login" aria-live="polite">
        <div className="brand">
          <span className="logo" aria-hidden="true" /> Time Manager
        </div>
        {state === 'loading' ? (
          <p className="muted">読み込み中…</p>
        ) : (
          <>
            <p className="error" role="alert">
              接続できませんでした。
            </p>
            <button
              className="primary"
              onClick={() => {
                setState('loading')
                setAttempt((n) => n + 1)
              }}
            >
              再読み込み
            </button>
          </>
        )}
      </div>
    </main>
  )

  function showGuest() {
    setState('guest')
  }
}

createRoot(document.getElementById('root')!).render(<App />)
