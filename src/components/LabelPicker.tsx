import { useState } from 'react'
import { SWATCH_COLORS, type Label } from '../lib/types'
import { ColorSwatches } from './ColorSwatches'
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
  const [color, setColor] = useState<string>(SWATCH_COLORS[5])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selectedIds = new Set(selected.map((l) => l.id))

  async function handleCreate() {
    if (!name.trim() || busy) return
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
        // Not a <form>: this renders inside the task detail form, and forms can't nest.
        <div className="mt-2 rounded-lg border border-edge bg-canvas p-2.5">
          <div className="flex gap-2">
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void handleCreate()
                }
              }}
              maxLength={40}
              placeholder="Label name"
              className="min-w-0 flex-1 rounded-md border border-edge bg-canvas px-2 py-1 text-xs text-ink-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
            <button
              type="button"
              onClick={() => void handleCreate()}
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
          <div className="mt-2">
            <ColorSwatches value={color} onChange={setColor} label="Label color" />
          </div>
          {error && <p className="mt-2 text-[11px] text-rose-600 dark:text-rose-400">{error}</p>}
        </div>
      )}
    </div>
  )
}
