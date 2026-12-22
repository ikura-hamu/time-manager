import { useCallback, useEffect, useState } from 'react'
import { ApiError, getEvents } from './api'
import { SignIn } from './auth/SignIn'
import { Dashboard } from './Dashboard'
import { Brand } from './ui'

export function App() {
  const [state, setState] = useState<'loading' | 'guest' | 'owner' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  const showGuest = useCallback(() => setState('guest'), [])

  useEffect(() => {
    let cancelled = false
    getEvents()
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
        <Brand />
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
}
