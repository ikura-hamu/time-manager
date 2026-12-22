import type { CSSProperties } from 'react'

const dayFormat = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo',
  month: 'long',
  day: 'numeric',
  weekday: 'short',
})

export function eventColor(id: string) {
  // The random UUID gives existing and new events a stable color.
  const hue = (Number.parseInt(id.slice(0, 8), 16) / 0x100000000) * 360
  return { '--event-hue': hue } as CSSProperties
}

export function formatDay(date: string) {
  return dayFormat.format(new Date(date + 'T00:00:00+09:00'))
}

export function formatDuration(ms: number, seconds = false) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor(total / 60) % 60
  if (seconds)
    return [hours, minutes, total % 60].map((part) => String(part).padStart(2, '0')).join(':')
  if (total < 60) return total ? total + '秒' : '1秒未満'
  return hours ? hours + '時間 ' + minutes + '分' : minutes + '分'
}
