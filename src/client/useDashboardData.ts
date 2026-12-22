import { useEffect, useState } from 'react'
import type { DayReport, Entry, Event, WeekReport } from '../model'
import {
  ApiError,
  createEvent,
  errorMessage,
  getActiveEntry,
  getDayReport,
  getEvents,
  getWeekReport,
  signOut,
  startEntry,
  stopEntry,
  updateEntry,
  updateEventOrder,
} from './api'

export function useDashboardData(
  reportKind: 'day' | 'week',
  reportDate: string,
  onSignOut: () => void,
) {
  const [events, setEvents] = useState<Event[]>()
  const [active, setActive] = useState<Entry | null>(null)
  const [daily, setDaily] = useState<DayReport>()
  const [weekly, setWeekly] = useState<WeekReport>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') setVersion((current) => current + 1)
    }
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    function handleFailure(failure: unknown) {
      if (cancelled) return
      if (failure instanceof ApiError && failure.status === 401) onSignOut()
      else setError(errorMessage(failure))
    }

    void Promise.all([getEvents(), getActiveEntry()])
      .then(([nextEvents, nextActive]) => {
        if (cancelled) return
        setEvents(nextEvents)
        setActive(nextActive)
      })
      .catch(handleFailure)

    const report = reportKind === 'week' ? getWeekReport(reportDate) : getDayReport(reportDate)
    void report
      .then((result) => {
        if (cancelled) return
        if ('entries' in result) setDaily(result)
        else setWeekly(result)
      })
      .catch(handleFailure)

    return () => {
      cancelled = true
    }
  }, [reportKind, reportDate, version, onSignOut])

  function reload() {
    setError('')
    setVersion((current) => current + 1)
  }

  async function mutate(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await action()
      return { ok: true } as const
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) onSignOut()
      else setError(errorMessage(failure))
      return { ok: false, failure } as const
    } finally {
      setBusy(false)
      setVersion((current) => current + 1)
    }
  }

  return {
    events,
    active,
    dayReport: daily?.date === reportDate ? daily : undefined,
    weekReport: weekly?.weekStart === reportDate ? weekly : undefined,
    error,
    busy,
    reload,
    start: (eventId: string) =>
      mutate(async () => {
        setActive(await startEntry(eventId))
      }),
    stop: (id: string) =>
      mutate(async () => {
        await stopEntry(id)
        setActive(null)
      }),
    async addEvent(name: string) {
      const { ok } = await mutate(async () => {
        await createEvent(name)
      })
      return ok
    },
    async saveOrder(order: Event[]) {
      const result = await mutate(async () => {
        await updateEventOrder(order.map((event) => event.id))
        setEvents(order)
      })
      if (result.ok) return 'saved'
      if (result.failure instanceof ApiError && result.failure.status === 409)
        return 'events-changed'
      return 'failed'
    },
    async editEntry(id: string, startedAt: string, endedAt: string) {
      await updateEntry(id, startedAt, endedAt)
      setVersion((current) => current + 1)
    },
    logOut: () =>
      mutate(async () => {
        await signOut()
        onSignOut()
      }),
  }
}
