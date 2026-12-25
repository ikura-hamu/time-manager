import { auth } from 'void/client'
import type { DayReport, Entry, Event, WeekReport } from '../model'

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

export async function api<T>(path: string, method = 'GET', body?: object): Promise<T> {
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

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : '通信に失敗しました。'
}

export function signIn(email: string, password: string) {
  return auth.signIn.email({ email, password })
}

export async function signOut() {
  const response = await auth.signOut()
  if (response.error) throw new Error('ログアウトできませんでした。')
}

export async function getEvents() {
  return (await api<{ events: Event[] }>('/events')).events
}

export async function getActiveEntry() {
  return (await api<{ entry: Entry | null }>('/entries/active')).entry
}

export function getDayReport(date: string) {
  return api<DayReport>('/reports/day?date=' + date)
}

export function getWeekReport(date: string) {
  return api<WeekReport>('/reports/week?date=' + date)
}

export function createEvent(name: string) {
  return api<{ event: Event }>('/events', 'POST', { name })
}

export function updateEventOrder(ids: string[]) {
  return api<{ ok: boolean }>('/events', 'PUT', { ids })
}

export async function startEntry(eventId: string) {
  return (await api<{ entry: Entry }>('/entries/start', 'POST', { eventId })).entry
}

export function stopEntry(id: string) {
  return api<{ entry: Entry }>('/entries/' + id + '/stop', 'POST')
}

export function updateEntry(id: string, startedAt: string, endedAt: string) {
  return api<{ entry: Entry }>('/entries/' + id, 'PATCH', { startedAt, endedAt })
}
