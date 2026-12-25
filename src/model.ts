export type Event = { id: string; name: string }
export type Entry = { id: string; eventId: string; startedAt: string; endedAt: string | null }
export type EntryChange = {
  id: number
  action: 'start' | 'stop' | 'edit'
  actor: 'owner' | 'mcp'
  clientId: string | null
  at: string
  previousStartedAt: string | null
  previousEndedAt: string | null
  startedAt: string
  endedAt: string | null
}
export type DayEntry = Entry & {
  history?: EntryChange[]
  visibleStartedAt: string
  visibleEndedAt: string | null
}
export type EventTotal = { eventId: string; eventName: string; durationMs: number }
export type DayReport = { date: string; entries: DayEntry[]; totals: EventTotal[] }
export type WeekReport = { weekStart: string; weekEndExclusive: string; totals: EventTotal[] }

const dayMs = 86_400_000
const tokyoOffset = 9 * 3_600_000

export function parseDay(date: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const utc = Date.parse(date + 'T00:00:00Z')
  if (!Number.isFinite(utc) || new Date(utc).toISOString().slice(0, 10) !== date) return null
  return utc - tokyoOffset
}

export function tokyoDay(time = Date.now()) {
  return new Date(time + tokyoOffset).toISOString().slice(0, 10)
}

export function shiftDay(date: string, days: number) {
  return tokyoDay(parseDay(date)! + days * dayMs)
}

export function weekStart(date: string) {
  const midday = new Date(parseDay(date)! + tokyoOffset)
  return shiftDay(date, -((midday.getUTCDay() + 6) % 7))
}

export function tokyoInput(iso: string) {
  return new Date(Date.parse(iso) + tokyoOffset).toISOString().slice(0, 23)
}

export function readTokyoInput(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/.test(value)) return null
  const time = Date.parse(value + '+09:00')
  if (
    !Number.isFinite(time) ||
    tokyoInput(new Date(time).toISOString()).slice(0, 16) !== value.slice(0, 16)
  )
    return null
  return new Date(time).toISOString()
}

export function overlap(start: number, end: number, from: number, to: number) {
  return Math.max(0, Math.min(end, to) - Math.max(start, from))
}

export function dayEntryPosition(entry: DayEntry, dayStart: number, now: number) {
  const start = Math.max(0, Date.parse(entry.visibleStartedAt) - dayStart)
  const end = Math.min(
    dayMs,
    (entry.visibleEndedAt ? Date.parse(entry.visibleEndedAt) : now) - dayStart,
  )
  return { top: (start / dayMs) * 100, height: (Math.max(0, end - start) / dayMs) * 100 }
}
