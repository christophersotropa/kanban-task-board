import { EMPTY_FILTERS, hasActiveFilters, toggleIn as toggle, type Filters } from '../lib/filters'
import type { Label } from '../lib/types'
import { PRIORITIES } from './fields'
import { LabelChip } from './LabelChip'

interface ToolbarProps {
  filters: Filters
  onChange: (next: Filters) => void
  labels: Label[]
  matchCount: number
  totalCount: number
}

export function Toolbar({ filters, onChange, labels, matchCount, totalCount }: ToolbarProps) {
  const active = hasActiveFilters(filters)

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-edge bg-canvas/60 px-4 py-2 sm:px-5">
      <label className="relative block w-full sm:w-64">
        <span className="sr-only">Search tasks</span>
        <svg
          viewBox="0 0 16 16"
          className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-400"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <circle cx="7" cy="7" r="4.5" />
          <path d="M10.5 10.5L14 14" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          value={filters.query}
          onChange={(e) => onChange({ ...filters, query: e.target.value })}
          placeholder="Search tasks…"
          className="w-full rounded-lg border border-edge bg-canvas py-1.5 pr-3 pl-8 text-xs text-ink-900 placeholder:text-ink-400 outline-none transition-shadow focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        />
      </label>

      <div className="flex items-center gap-1" role="group" aria-label="Filter by priority">
        {PRIORITIES.map((p) => {
          const on = filters.priorities.has(p.value)
          return (
            <button
              key={p.value}
              type="button"
              aria-pressed={on}
              onClick={() => onChange({ ...filters, priorities: toggle(filters.priorities, p.value) })}
              className={`rounded-md px-2 py-1 text-[11px] font-medium ring-1 ring-inset transition-colors ${
                on
                  ? 'bg-ink-900 text-canvas ring-ink-900'
                  : 'bg-canvas text-ink-500 ring-edge hover:text-ink-900'
              }`}
            >
              {p.label}
            </button>
          )
        })}
      </div>

      {labels.length > 0 && (
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter by label">
          {labels.map((label) => (
            <LabelChip
              key={label.id}
              label={label}
              selected={filters.labelIds.has(label.id)}
              onClick={() => onChange({ ...filters, labelIds: toggle(filters.labelIds, label.id) })}
            />
          ))}
        </div>
      )}

      {active && (
        <div className="ml-auto flex items-center gap-2 text-[11px] text-ink-500">
          <span>
            {matchCount} of {totalCount} tasks
          </span>
          <button
            type="button"
            onClick={() => onChange(EMPTY_FILTERS)}
            className="rounded-md px-1.5 py-0.5 font-medium text-brand-600 transition-colors hover:bg-brand-50"
          >
            Clear
          </button>
        </div>
      )}
    </div>
  )
}
