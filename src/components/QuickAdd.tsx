import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Spinner } from './NewTaskDialog'

interface QuickAddProps {
  onAdd: (title: string) => Promise<{ error: string | null }>
}

/**
 * Trello-style inline composer at the bottom of a column. Enter adds and keeps
 * the composer open for rapid entry; Escape or clicking away closes it.
 */
export function QuickAdd({ onAdd }: QuickAddProps) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (!open) return
    textareaRef.current?.focus()
    const onPointerDown = (e: PointerEvent) => {
      if (formRef.current && !formRef.current.contains(e.target as Node)) close()
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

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
    setTitle('')
    textareaRef.current?.focus()
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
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
        className="mx-2 mb-2 flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs font-medium text-ink-500 transition-colors hover:bg-ink-900/[0.06] hover:text-ink-900"
      >
        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M8 3.5v9M3.5 8h9" strokeLinecap="round" />
        </svg>
        Add a card
      </button>
    )
  }

  return (
    <form
      ref={formRef}
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
      className="mx-2 mb-2"
    >
      <textarea
        ref={textareaRef}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={onKeyDown}
        rows={2}
        maxLength={200}
        placeholder="Enter a title for this card…"
        className="w-full resize-none rounded-lg border border-edge bg-canvas px-3 py-2 text-[13px] text-ink-900 shadow-card outline-none placeholder:text-ink-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
      />
      {error && <p className="mt-1 text-[11px] text-rose-600">{error}</p>}
      <div className="mt-1.5 flex items-center gap-1.5">
        <button
          type="submit"
          disabled={busy || !title.trim()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 disabled:opacity-50"
        >
          {busy && <Spinner className="size-3" />}
          Add card
        </button>
        <button
          type="button"
          onClick={close}
          aria-label="Cancel"
          className="rounded-md p-1.5 text-ink-500 transition-colors hover:bg-ink-900/[0.06] hover:text-ink-900"
        >
          <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M4 4l8 8M12 4l-8 8" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </form>
  )
}
