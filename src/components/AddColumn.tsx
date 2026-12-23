import { useState, type KeyboardEvent } from 'react'
import { Spinner } from './NewTaskDialog'

interface AddColumnProps {
  onAdd: (title: string) => Promise<{ error: string | null }>
}

/** "Add column" tile at the end of the board; expands into a one-field composer. */
export function AddColumn({ onAdd }: AddColumnProps) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function close() {
    setOpen(false)
    setTitle('')
    setError(null)
  }

  async function submit() {
    const trimmed = title.trim()
    if (!trimmed || busy) return
    setBusy(true)
    setError(null)
    const result = await onAdd(trimmed)
    setBusy(false)
    if (result.error) {
      setError(result.error)
      return
    }
    close()
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault()
      void submit()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      close()
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-[82vw] shrink-0 snap-center items-center gap-1.5 rounded-xl border border-dashed border-ink-400/50 px-3 py-2.5 text-left text-[13px] font-medium text-ink-500 transition-colors hover:border-ink-500 hover:bg-column hover:text-ink-900 sm:w-72 sm:snap-align-none"
      >
        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M8 3.5v9M3.5 8h9" strokeLinecap="round" />
        </svg>
        Add column
      </button>
    )
  }

  return (
    <div className="w-[82vw] shrink-0 snap-center rounded-xl bg-column p-2 ring-1 ring-ink-900/[0.04] sm:w-72 sm:snap-align-none">
      <input
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={onKeyDown}
        maxLength={60}
        placeholder="Column name"
        aria-label="Column name"
        className="w-full rounded-lg border border-edge bg-canvas px-3 py-2 text-[13px] text-ink-900 outline-none placeholder:text-ink-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
      />
      {error && <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">{error}</p>}
      <div className="mt-1.5 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => void submit()}
          disabled={busy || !title.trim()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 disabled:opacity-50"
        >
          {busy && <Spinner className="size-3" />}
          Add column
        </button>
        <button
          type="button"
          onClick={close}
          className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-500 transition-colors hover:bg-ink-900/[0.06] hover:text-ink-900"
        >
          Cancel
        </button>
      </div>
    </div>
  )
}
