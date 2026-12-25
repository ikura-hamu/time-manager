import { useState } from 'react'
import { api, errorMessage } from '../api'

type Connection = { id: string; name: string; scopes: string[] }

export function AiConnections() {
  const [connections, setConnections] = useState<Connection[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function refresh(id?: string) {
    setBusy(true)
    setError('')
    try {
      if (id) await api('/ai-connections/' + encodeURIComponent(id), 'DELETE')
      setConnections((await api<{ connections: Connection[] }>('/ai-connections')).connections)
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <details
      className="panel"
      onToggle={(event) => {
        if (event.currentTarget.open) void refresh()
      }}
    >
      <summary>AI 接続</summary>
      {busy && <p className="muted">更新中…</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!busy && !error && connections.length === 0 && (
        <p className="muted">有効な接続はありません。</p>
      )}
      <ul className="list-rows">
        {connections.map((connection) => (
          <li key={connection.id}>
            <div>
              <strong>{connection.name}</strong>
              <p className="muted">
                {connection.scopes
                  .filter((scope) => scope !== 'offline_access')
                  .map((scope) => (scope === 'read' ? '閲覧' : '計測'))
                  .join('・')}{' '}
                · {connection.id.slice(-8)}
              </p>
            </div>
            <button
              className="quiet"
              disabled={busy}
              onClick={() => {
                if (window.confirm(connection.name + ' の接続を取り消しますか？'))
                  void refresh(connection.id)
              }}
            >
              取り消す
            </button>
          </li>
        ))}
      </ul>
    </details>
  )
}
