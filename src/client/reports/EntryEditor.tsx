import { useEffect, useRef, useState, type FormEvent } from 'react'
import { readTokyoInput, tokyoInput, type Entry } from '../../model'
import { errorMessage } from '../api'

export function EntryEditor({
  entry,
  onClose,
  onSave,
}: {
  entry: Entry
  onClose: () => void
  onSave: (startedAt: string, endedAt: string) => Promise<void>
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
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
    <dialog
      className="panel editor-dialog"
      ref={dialog}
      aria-labelledby="edit-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
    >
      <form className="editor" onSubmit={submit}>
        <h2 id="edit-title">記録を編集</h2>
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
    </dialog>
  )
}
