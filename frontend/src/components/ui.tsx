import { useId, useState, type ReactNode } from 'react'
import { errorMessage } from '../format'

export function Tabs({ tabs, initial }: { tabs: { id: string; label: string; content: ReactNode }[]; initial?: string }) {
  const [active, setActive] = useState(initial ?? tabs[0]?.id)
  const id = useId()
  const current = tabs.find((t) => t.id === active) ?? tabs[0]
  return (
    <div className="tabs">
      <div role="tablist" className="tab-list">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            id={`${id}-${t.id}`}
            aria-selected={t.id === current.id}
            className={t.id === current.id ? 'tab active' : 'tab'}
            onClick={() => setActive(t.id)}
            type="button"
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-labelledby={`${id}-${current.id}`} className="tab-panel">
        {current.content}
      </div>
    </div>
  )
}

export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {error && <span className="field-error">{error}</span>}
    </label>
  )
}

export function ErrorBanner({ error }: { error: unknown }) {
  if (!error) return null
  return <div role="alert" className="banner error">{errorMessage(error)}</div>
}

export function Notice({ children }: { children: ReactNode }) {
  return <div role="status" className="banner info">{children}</div>
}

export function Loading() {
  return <p className="muted">Loading…</p>
}

export function StatusBadge({ status }: { status: string }) {
  return <span className={`badge badge-${status.toLowerCase()}`}>{status.replace(/_/g, ' ')}</span>
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="muted empty">{children}</p>
}
