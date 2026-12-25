import { useState, type FormEvent } from 'react'
import { signIn } from '../api'
import { Brand } from '../ui'
import './auth.css'

export function SignIn({
  onSuccess,
  oauthSignIn,
}: {
  onSuccess: () => void
  oauthSignIn?: (email: string, password: string) => Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const email = String(fields.get('email')).trim()
      const password = String(fields.get('password'))
      if (oauthSignIn) {
        await oauthSignIn(email, password)
        return
      }
      const result = await signIn(email, password)
      if (result.error) {
        setError(
          result.error.status === 429
            ? 'しばらく待ってからお試しください。'
            : 'ログインできませんでした。入力内容を確認してください。',
        )
      } else onSuccess()
    } catch (failure) {
      setError(
        oauthSignIn && failure instanceof Error
          ? failure.message
          : '通信に失敗しました。もう一度お試しください。',
      )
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
