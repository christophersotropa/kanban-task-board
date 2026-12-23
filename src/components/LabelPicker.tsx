import { useState, type FormEvent } from 'react'
import { LABEL_COLORS, type Label } from '../lib/types'
import { LabelChip } from './LabelChip'
import { Spinner } from './NewTaskDialog'

interface LabelPickerProps {
  allLabels: Label[]
  selected: Label[]
  onToggle: (label: Label) => void
  onCreate: (name: string, color: string) => Promise<{ data: Label | null; error: string | null }>
  onDelete: (label: Label) => void
}

/** Toggleable list of the user's labels plus an inline "new label" form. */
export function LabelPicker({ allLabels, selected, onToggle, onCreate, onDelete }: LabelPickerProps) {
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [color, setColor] = useState<string>(LABEL_COLORS[5])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selectedIds = new Set(selected.map((l) => l.id))

  async function handleCreate(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    setError(null)
    const result = await onCreate(name, color)
    setBusy(false)
    if (result.error || !result.data) {
      setError(result.error ?? 'Could not create the label.')
      return
    }
    onToggle(result.data)
    setName('')
    setCreating(false)
  }

  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {allLabels.map((label) => (
          <LabelChip
            key={label.id}
            label={label}
            size="md"
            selected={selectedIds.has(label.id)}
            onClick={() => onToggle(label)}
            onRemove={() => onDelete(label)}
          />
        ))}
        {!creating && (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="inline-flex items-center gap-1 rounded-md border border-dashed border-edge px-2 py-1 text-xs font-medium text-ink-500 transition-colors hover:border-ink-400 hover:text-ink-700"
          >
            <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M8 3.5v9M3.5 8h9" strokeLinecap="round" />
            </svg>
            New label
          </button>
        )}
      </div>
      {allLabels.length === 0 && !creating && (
        <p className="mt-1.5 text-[11px] text-ink-400">No labels yet — create one to tag tasks.</p>
      )}

      {creating && (
        <form onSubmit={handleCreate} className="mt-2 rounded-lg border border-edge bg-canvas p-2.5">
          <div className="flex gap-2">
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              placeholder="Label name"
              className="min-w-0 flex-1 rounded-md border border-edge bg-canvas px-2 py-1 text-xs text-ink-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
            <button
              type="submit"
              disabled={busy || !name.trim()}
              className="inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {busy && <Spinner className="size-3" />}
              Add
            </button>
            <button
              type="button"
              onClick={() => {
                setCreating(false)
                setError(null)
              }}
              className="rounded-md px-2 py-1 text-xs font-medium text-ink-500 hover:bg-edge"
            >
              Cancel
            </button>
          </div>
          <div className="mt-2 flex items-center gap-1.5" role="radiogroup" aria-label="Label color">
            {LABEL_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                aria-label={c}
                onClick={() => setColor(c)}
                style={{ backgroundColor: c }}
                className={`size-5 rounded-full transition-transform ${
                  color === c ? 'scale-110 ring-2 ring-ink-900/70 ring-offset-1' : 'hover:scale-110'
                }`}
              />
            ))}
          </div>
          {error && <p className="mt-2 text-[11px] text-rose-600 dark:text-rose-400">{error}</p>}
        </form>
      )}
    </div>
  )
}
