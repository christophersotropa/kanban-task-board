import { useState } from 'react'
import type { Member } from '../lib/types'
import { Avatar } from './Avatar'
import { MemberForm } from './MemberForm'

interface MemberPickerProps {
  allMembers: Member[]
  selected: Member[]
  onToggle: (member: Member) => void
  onCreate: (name: string, color: string) => Promise<{ data: Member | null; error: string | null }>
  onDelete: (member: Member) => void
}

/** Toggleable team roster for assigning a task, plus inline member creation. */
export function MemberPicker({ allMembers, selected, onToggle, onCreate, onDelete }: MemberPickerProps) {
  const [creating, setCreating] = useState(false)
  const selectedIds = new Set(selected.map((m) => m.id))

  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {allMembers.map((member) => {
          const on = selectedIds.has(member.id)
          return (
            <span key={member.id} className="group/member relative">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onToggle(member)}
                className={`inline-flex items-center gap-1.5 rounded-full py-0.5 pr-2.5 pl-0.5 text-xs font-medium transition-colors ${
                  on
                    ? 'bg-brand-50 text-ink-900 ring-1.5 ring-brand-500/60 ring-inset'
                    : 'bg-canvas text-ink-700 ring-1 ring-edge ring-inset hover:bg-edge/60'
                }`}
              >
                <Avatar member={member} size="sm" />
                {member.name}
                {on && (
                  <svg viewBox="0 0 16 16" className="size-3 text-brand-600" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M3.5 8.5l3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
              <button
                type="button"
                aria-label={`Remove ${member.name} from the team`}
                title={`Remove ${member.name} from the team`}
                onClick={() => onDelete(member)}
                className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-ink-500 text-canvas shadow transition-colors hover:bg-rose-600 hover:text-white"
              >
                <svg viewBox="0 0 16 16" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" strokeLinecap="round" />
                </svg>
              </button>
            </span>
          )
        })}
        {!creating && (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-edge px-2.5 py-1 text-xs font-medium text-ink-500 transition-colors hover:border-ink-400 hover:text-ink-700"
          >
            <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M8 3.5v9M3.5 8h9" strokeLinecap="round" />
            </svg>
            Add member
          </button>
        )}
      </div>
      {allMembers.length === 0 && !creating && (
        <p className="mt-1.5 text-[11px] text-ink-400">No team yet — add people to assign work.</p>
      )}
      {creating && (
        <div className="mt-2">
          <MemberForm onCreate={onCreate} onCreated={onToggle} onCancel={() => setCreating(false)} />
        </div>
      )}
    </div>
  )
}
