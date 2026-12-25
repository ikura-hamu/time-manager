import { useEffect, useState } from 'react'
import { shiftDay, tokyoDay, weekStart } from '../model'
import { AiConnections } from './auth/AiConnections'
import { formatDay } from './presentation'
import { DayScreen } from './reports/DayScreen'
import { Totals } from './reports/Totals'
import { TimerScreen } from './timer/TimerScreen'
import { Brand, Loading } from './ui'
import { useDashboardData } from './useDashboardData'
import './dashboard.css'

type Tab = 'timer' | 'day' | 'week'
const tabs: { id: Tab; name: string }[] = [
  { id: 'timer', name: '計測' },
  { id: 'day', name: '日別' },
  { id: 'week', name: '週別' },
]

export function Dashboard({ onSignOut }: { onSignOut: () => void }) {
  const [tab, setTab] = useState<Tab>('timer')
  const [date, setDate] = useState<string>()
  const [now, setNow] = useState(Date.now)
  const today = tokyoDay(now)
  const shownDate = date ?? today
  const shownWeek = weekStart(shownDate)
  const data = useDashboardData(
    tab === 'week' ? 'week' : 'day',
    tab === 'timer' ? today : tab === 'week' ? shownWeek : shownDate,
    onSignOut,
  )

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [])

  const heading =
    tab === 'timer'
      ? '計測'
      : tab === 'week'
        ? formatDay(shownWeek) + ' 〜 ' + formatDay(shiftDay(shownWeek, 6))
        : formatDay(shownDate)
  const step = tab === 'week' ? 7 : 1

  return (
    <>
      <header className="top">
        <div className="frame top-inner">
          <Brand />
          <button className="quiet logout" onClick={() => void data.logOut()} disabled={data.busy}>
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
              onClick={() => setTab(choice.id)}
            >
              {choice.name}
            </button>
          ))}
        </nav>
        <div className="heading">
          <div>
            {tab !== 'timer' && <p className="muted">日本時間</p>}
            <h1>{heading}</h1>
          </div>
          {tab !== 'timer' && (
            <div className="date-buttons actions">
              {tab === 'day' && shownDate !== today && (
                <button className="quiet today-button" onClick={() => setDate(undefined)}>
                  今日
                </button>
              )}
              <button
                className="quiet"
                aria-label={tab === 'week' ? '前の週' : '前の日'}
                onClick={() => setDate(shiftDay(shownDate, -step))}
              >
                ‹
              </button>
              <button
                className="quiet"
                aria-label={tab === 'week' ? '次の週' : '次の日'}
                onClick={() => setDate(shiftDay(shownDate, step))}
              >
                ›
              </button>
            </div>
          )}
        </div>
        {data.error && (
          <p className="error panel" role="alert">
            {data.error}{' '}
            <button className="quiet" onClick={data.reload}>
              再読み込み
            </button>
          </p>
        )}
        <TimerScreen
          visible={tab === 'timer'}
          now={now}
          dayReport={data.dayReport}
          events={data.events}
          active={data.active}
          busy={data.busy}
          onStart={data.start}
          onStop={data.stop}
          onAdd={data.addEvent}
          onSaveOrder={data.saveOrder}
        />
        {tab === 'day' &&
          (data.dayReport && data.events ? (
            <DayScreen
              key={shownDate}
              report={data.dayReport}
              events={data.events}
              now={now}
              onEdit={data.editEntry}
            />
          ) : (
            <Loading />
          ))}
        {tab === 'week' &&
          (data.weekReport ? <Totals totals={data.weekReport.totals} /> : <Loading />)}
        <AiConnections />
      </main>
    </>
  )
}
