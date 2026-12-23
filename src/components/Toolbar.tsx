import { useState } from 'react'
import { EMPTY_FILTERS, hasActiveFilters, toggleIn as toggle, type Filters } from '../lib/filters'
import type { Label, Member } from '../lib/types'
import { Avatar } from './Avatar'
import { PRIORITIES } from './fields'
import { LabelChip } from './LabelChip'
import { MemberForm } from './MemberForm'

interface ToolbarProps {
  filters: Filters
  onChange: (next: Filters) => void
  labels: Label[]
  members: Member[]
  onCreateMember: (name: string, color: string) => Promise<{ data: Member | null; error: string | null }>
  onDeleteLabel: (label: Label) => void
  onDeleteMember: (member: Member) => void
  matchCount: number
  totalCount: number
}

export function Toolbar({
  filters,
  onChange,
  labels,
  members,
  onCreateMember,
  onDeleteLabel,
  onDeleteMember,
  matchCount,
  totalCount,
}: ToolbarProps) {
  const active = hasActiveFilters(filters)
  const [addingMember, setAddingMember] = useState(false)
  // Edit mode turns the label and member filters into delete buttons.
  const [editing, setEditing] = useState(false)
  const canEdit = labels.length + members.length > 0
  const managing = editing && canEdit

  return (
    <div className="border-b border-edge bg-canvas/60">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 sm:px-5">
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
            {labels.map((label) =>
              managing ? (
                <LabelChip key={label.id} label={label} onRemove={() => onDeleteLabel(label)} />
              ) : (
                <LabelChip
                  key={label.id}
                  label={label}
                  selected={filters.labelIds.has(label.id)}
                  onClick={() => onChange({ ...filters, labelIds: toggle(filters.labelIds, label.id) })}
                />
              ),
            )}
          </div>
        )}

        {/* Team: avatars double as assignee filters. */}
        <div className="flex items-center gap-1.5" role="group" aria-label="Filter by assignee">
          {members.length > 0 && (
            <div className={`flex ${managing ? 'gap-1.5' : '-space-x-1'}`}>
              {members.map((member) => {
                const on = filters.memberIds.has(member.id)
                if (managing) {
                  return (
                    <button
                      key={member.id}
                      type="button"
                      title={`Remove ${member.name}`}
                      aria-label={`Remove ${member.name} from the team`}
                      onClick={() => onDeleteMember(member)}
                      className="relative rounded-full ring-2 ring-canvas transition-shadow hover:ring-rose-500"
                    >
                      <Avatar member={member} size="md" />
                      <span className="absolute -top-1 -right-1 flex size-3.5 items-center justify-center rounded-full bg-rose-600 text-white">
                        <svg viewBox="0 0 16 16" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="2.25">
                          <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" strokeLinecap="round" />
                        </svg>
                      </span>
                    </button>
                  )
                }
                return (
                  <button
                    key={member.id}
                    type="button"
                    aria-pressed={on}
                    title={member.name}
                    onClick={() => onChange({ ...filters, memberIds: toggle(filters.memberIds, member.id) })}
                    className={`rounded-full ring-2 transition-[transform,box-shadow] hover:z-10 hover:scale-110 ${
                      on ? 'z-10 scale-110 ring-brand-600' : 'ring-canvas'
                    }`}
                  >
                    <Avatar member={member} size="md" />
                  </button>
                )
              })}
            </div>
          )}
          <button
            type="button"
            onClick={() => setAddingMember((v) => !v)}
            aria-expanded={addingMember}
            title="Add a team member"
            className="inline-flex size-7 items-center justify-center rounded-full border border-dashed border-ink-400/70 text-ink-500 transition-colors hover:border-ink-700 hover:text-ink-900"
          >
            <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M8 3.5v9M3.5 8h9" strokeLinecap="round" />
            </svg>
            <span className="sr-only">Add a team member</span>
          </button>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            aria-pressed={managing}
            title="Delete labels or team members"
            className={`rounded-md px-2 py-1 text-[11px] font-medium ring-1 ring-inset transition-colors ${
              managing
                ? 'bg-ink-900 text-canvas ring-ink-900'
                : 'bg-canvas text-ink-500 ring-edge hover:text-ink-900'
            }`}
          >
            {managing ? 'Done' : 'Edit'}
          </button>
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

      {addingMember && (
        <div className="px-4 pb-2.5 sm:px-5">
          <div className="max-w-sm">
            <MemberForm onCreate={onCreateMember} onCancel={() => setAddingMember(false)} />
          </div>
        </div>
      )}
    </div>
  )
}
