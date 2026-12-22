import { useState, type FormEvent } from 'react'
import { signIn } from '../api'
import { Brand } from '../ui'
import './auth.css'

export function SignIn({ onSuccess }: { onSuccess: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const result = await signIn(
        String(fields.get('email')).trim(),
        String(fields.get('password')),
      )
      if (result.error) {
        setError(
          result.error.status === 429
            ? 'しばらく待ってからお試しください。'
            : 'ログインできませんでした。入力内容を確認してください。',
        )
      } else onSuccess()
    } catch {
      setError('通信に失敗しました。もう一度お試しください。')
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="login-wrap">
      <form className="panel login" onSubmit={submit}>
        <Brand />
        <h1>ログイン</h1>
        <label>
          メールアドレス
          <input type="email" name="email" autoComplete="username" required />
        </label>
        <label>
          パスワード
          <input type="password" name="password" autoComplete="current-password" required />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          {busy ? 'ログイン中…' : 'ログイン'}
        </button>
      </form>
    </main>
  )
}
