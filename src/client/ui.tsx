export function Brand() {
  return (
    <div className="brand">
      <span className="logo" aria-hidden="true" /> Time Manager
    </div>
  )
}

export function Loading() {
  return (
    <p aria-live="polite" className="muted">
      読み込み中…
    </p>
  )
}
