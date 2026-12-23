import { useState } from 'react'
import { SWATCH_COLORS, type Member } from '../lib/types'
import { ColorSwatches } from './ColorSwatches'
import { Spinner } from './NewTaskDialog'

interface MemberFormProps {
  onCreate: (name: string, color: string) => Promise<{ data: Member | null; error: string | null }>
  onCreated?: (member: Member) => void
  onCancel: () => void
}

/** Inline "add a team member" form: name + avatar color. */
export function MemberForm({ onCreate, onCreated, onCancel }: MemberFormProps) {
  const [name, setName] = useState('')
  const [color, setColor] = useState<string>(SWATCH_COLORS[6])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit() {
    if (!name.trim() || busy) return
    setBusy(true)
    setError(null)
    const result = await onCreate(name, color)
    setBusy(false)
    if (result.error || !result.data) {
      setError(result.error ?? 'Could not add the member.')
      return
    }
    onCreated?.(result.data)
    onCancel()
  }

  return (
    // Not a <form>: this can render inside the task detail form, and forms can't nest.
    <div className="rounded-lg border border-edge bg-canvas p-2.5">
      <div className="flex gap-2">
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              void handleSubmit()
            }
          }}
          maxLength={60}
          placeholder="Member name"
          className="min-w-0 flex-1 rounded-md border border-edge bg-canvas px-2 py-1 text-xs text-ink-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        />
        <button
          type="button"
          onClick={() => void handleSubmit()}
          disabled={busy || !name.trim()}
          className="inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {busy && <Spinner className="size-3" />}
          Add
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md px-2 py-1 text-xs font-medium text-ink-500 hover:bg-edge"
        >
          Cancel
        </button>
      </div>
      <div className="mt-2">
        <ColorSwatches value={color} onChange={setColor} label="Avatar color" />
      </div>
      {error && <p className="mt-2 text-[11px] text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  )
}
