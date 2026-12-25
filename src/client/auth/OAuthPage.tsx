import { useState } from 'react'
import { SignIn } from './SignIn'
import { Brand } from '../ui'

export async function oauthRequest(path: string, body: object) {
  const response = await fetch('/api/auth' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ ...body, oauth_query: location.search.slice(1) }),
  })
  const data = await response.json()
  if (!response.ok) throw new Error('AI 接続を認可できませんでした。接続元からやり直してください。')
  return data as { url?: string }
}

export function OAuthPage({ login }: { login: boolean }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const query = new URLSearchParams(location.search)
  const scopes = new Set(query.get('scope')?.split(' '))
  const destination = URL.canParse(query.get('redirect_uri') ?? '')
    ? new URL(query.get('redirect_uri')!).host
    : ''
  if (login)
    return (
      <SignIn
        onSuccess={() => {}}
        oauthSignIn={async (email, password) => {
          const response = await oauthRequest('/sign-in/email', { email, password })
          if (!response.url) throw new Error('接続を続行できませんでした。')
          location.assign(response.url)
        }}
      />
    )
  async function consent(accept: boolean, write: boolean) {
    setBusy(true)
    setError('')
    try {
      const scope = [...scopes].filter((value) => write || value !== 'timer').join(' ')
      const response = await oauthRequest('/oauth2/consent', { accept, scope })
      if (!response.url) throw new Error('接続を続行できませんでした。')
      location.assign(response.url)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '接続できませんでした。')
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="login-wrap">
      <section className="panel login">
        <Brand />
        <h1>AI 接続の許可</h1>
        <p>接続先 {destination || '不明'}</p>
        <ul>
          {scopes.has('read') && <li>イベントと時間記録の読み取り</li>}
          {scopes.has('timer') && <li>計測の開始・終了</li>}
          {scopes.has('offline_access') && <li>接続の継続</li>}
        </ul>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy} onClick={() => void consent(true, true)}>
          許可
        </button>
        {scopes.has('read') && scopes.has('timer') && (
          <button className="quiet" disabled={busy} onClick={() => void consent(true, false)}>
            読み取りだけ許可
          </button>
        )}
        <button className="quiet" disabled={busy} onClick={() => void consent(false, false)}>
          拒否
        </button>
      </section>
    </main>
  )
}
