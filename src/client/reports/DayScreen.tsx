import { useState } from 'react'
import type { DayReport, Entry, Event } from '../../model'
import { EntryEditor } from './EntryEditor'
import { Timeline } from './Timeline'
import { Totals } from './Totals'
import './reports.css'

export function DayScreen({
  report,
  events,
  now,
  onEdit,
}: {
  report: DayReport
  events: Event[]
  now: number
  onEdit: (id: string, startedAt: string, endedAt: string) => Promise<void>
}) {
  const [editing, setEditing] = useState<Entry>()
  return (
    <>
      <Totals totals={report.totals} />
      <Timeline report={report} events={events} now={now} onEdit={setEditing} />
      {editing && (
        <EntryEditor
          key={editing.id}
          entry={editing}
          onClose={() => setEditing(undefined)}
          onSave={async (startedAt, endedAt) => {
            await onEdit(editing.id, startedAt, endedAt)
            setEditing(undefined)
          }}
        />
      )}
    </>
  )
}
