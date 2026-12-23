import { useEffect, useState, type FormEvent } from 'react'
import type { TaskPatch } from '../hooks/useTasks'
import { useTaskTimeline } from '../hooks/useTaskTimeline'
import {
  COLUMNS,
  type Label,
  type Member,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from '../lib/types'
import { ActivityTimeline } from './ActivityTimeline'
import { PRIORITIES, fieldClass, labelClass } from './fields'
import { LabelPicker } from './LabelPicker'
import { MemberPicker } from './MemberPicker'
import { Spinner } from './NewTaskDialog'

type Result = { error: string | null }
type Created<T> = { data: T | null; error: string | null }

interface TaskDetailPanelProps {
  /** Render with `key={task.id}` so the draft resets when another task opens. */
  task: Task
  userId: string | null
  allLabels: Label[]
  allMembers: Member[]
  onClose: () => void
  onSave: (taskId: string, patch: TaskPatch) => Promise<Result>
  onDelete: (taskId: string) => Promise<Result>
  /** Label and assignee changes save immediately (not part of the Save button). */
  onSetLabels: (taskId: string, labels: Label[]) => Promise<Result>
  onCreateLabel: (name: string, color: string) => Promise<Created<Label>>
  onDeleteLabel: (label: Label) => void
  onSetAssignees: (taskId: string, members: Member[]) => Promise<Result>
  onCreateMember: (name: string, color: string) => Promise<Created<Member>>
  onDeleteMember: (member: Member) => void
  /** Keeps the card's comment badge in sync (+1 / -1). */
  onCommentCountChange: (taskId: string, delta: number) => void
}

interface Draft {
  title: string
  description: string
  priority: TaskPriority
  due_date: string
  status: TaskStatus
}

function toDraft(task: Task): Draft {
  return {
    title: task.title,
    description: task.description ?? '',
    priority: task.priority,
    due_date: task.due_date ?? '',
    status: task.status,
  }
}

function diff(task: Task, draft: Draft): TaskPatch {
  const patch: TaskPatch = {}
  const title = draft.title.trim()
  const description = draft.description.trim() || null
  const due_date = draft.due_date || null
  if (title !== task.title) patch.title = title
  if (description !== task.description) patch.description = description
  if (draft.priority !== task.priority) patch.priority = draft.priority
  if (due_date !== task.due_date) patch.due_date = due_date
  if (draft.status !== task.status) patch.status = draft.status
  return patch
}

const FORM_ID = 'task-detail-form'

/** Slide-over panel for viewing, editing and deleting a single task. */
export function TaskDetailPanel({
  task,
  userId,
  allLabels,
  allMembers,
  onClose,
  onSave,
  onDelete,
  onSetLabels,
  onCreateLabel,
  onDeleteLabel,
  onSetAssignees,
  onCreateMember,
  onDeleteMember,
  onCommentCountChange,
}: TaskDetailPanelProps) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(task))
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const timeline = useTaskTimeline(task.id, userId)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const patch = diff(task, draft)
  const dirty = Object.keys(patch).length > 0
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }))

  async function handleSave(event: FormEvent) {
    event.preventDefault()
    if (!dirty) return
    if (!draft.title.trim()) {
      setError('A task needs a title.')
      return
    }
    setSaving(true)
    setError(null)
    const result = await onSave(task.id, patch)
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return
    }
    void timeline.refresh()
  }

  async function handleDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    setDeleting(true)
    setError(null)
    const result = await onDelete(task.id)
    setDeleting(false)
    if (result.error) {
      setError(result.error)
      setConfirmDelete(false)
      return
    }
    onClose()
  }

  async function toggleLabel(label: Label) {
    const has = task.labels.some((l) => l.id === label.id)
    const next = has ? task.labels.filter((l) => l.id !== label.id) : [...task.labels, label]
    const result = await onSetLabels(task.id, next)
    if (result.error) setError(result.error)
    else void timeline.refresh()
  }

  async function toggleMember(member: Member) {
    const has = task.assignees.some((m) => m.id === member.id)
    const next = has ? task.assignees.filter((m) => m.id !== member.id) : [...task.assignees, member]
    const result = await onSetAssignees(task.id, next)
    if (result.error) setError(result.error)
    else void timeline.refresh()
  }

  async function addComment(body: string) {
    const result = await timeline.addComment(body)
    if (!result.error) onCommentCountChange(task.id, 1)
    return result
  }

  async function deleteComment(commentId: string) {
    const result = await timeline.deleteComment(commentId)
    if (!result.error) onCommentCountChange(task.id, -1)
    return result
  }

  const created = new Date(task.created_at).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })

  return (
    <>
      <button
        type="button"
        aria-label="Close task details"
        onClick={onClose}
        className="fixed inset-0 z-20 bg-black/30 backdrop-blur-[1px]"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-detail-heading"
        className="fixed inset-y-0 right-0 z-30 flex w-[min(28rem,100vw)] flex-col border-l border-edge bg-surface shadow-2xl animate-[slide-in_200ms_cubic-bezier(0.2,0,0,1)]"
      >
        <header className="flex items-center gap-2 border-b border-edge bg-canvas px-5 py-3">
          <h2 id="task-detail-heading" className="text-sm font-semibold text-ink-900">
            Task details
          </h2>
          <span className="text-[11px] text-ink-400">Created {created}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="ml-auto rounded-md p-1 text-ink-400 transition-colors hover:bg-edge hover:text-ink-700"
          >
            <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M4 4l8 8M12 4l-8 8" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <div className="scrollbar-thin flex-1 overflow-y-auto">
          <form id={FORM_ID} onSubmit={handleSave} className="space-y-4 p-5">
            <div>
              <label htmlFor="detail-title" className={labelClass}>
                Title
              </label>
              <input
                id="detail-title"
                value={draft.title}
                onChange={(e) => set('title', e.target.value)}
                maxLength={200}
                className={`${fieldClass} font-medium`}
              />
            </div>

            <div>
              <label htmlFor="detail-description" className={labelClass}>
                Description
              </label>
              <textarea
                id="detail-description"
                value={draft.description}
                onChange={(e) => set('description', e.target.value)}
                rows={4}
                placeholder="Add context, links, or acceptance criteria…"
                className={`${fieldClass} resize-none`}
              />
            </div>

            <div>
              <span className={labelClass}>Assignees</span>
              <MemberPicker
                allMembers={allMembers}
                selected={task.assignees}
                onToggle={toggleMember}
                onCreate={onCreateMember}
                onDelete={onDeleteMember}
              />
            </div>

            <div>
              <span className={labelClass}>Labels</span>
              <LabelPicker
                allLabels={allLabels}
                selected={task.labels}
                onToggle={toggleLabel}
                onCreate={onCreateLabel}
                onDelete={onDeleteLabel}
              />
            </div>

            <div>
              <label htmlFor="detail-status" className={labelClass}>
                Column
              </label>
              <select
                id="detail-status"
                value={draft.status}
                onChange={(e) => set('status', e.target.value as TaskStatus)}
                className={fieldClass}
              >
                {COLUMNS.map((c) => (
                  <option key={c.status} value={c.status}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className={labelClass}>Priority</span>
                <div className="flex rounded-lg border border-edge bg-canvas p-0.5">
                  {PRIORITIES.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => set('priority', p.value)}
                      className={`flex-1 rounded-md py-1 text-xs font-medium transition-colors ${
                        draft.priority === p.value
                          ? 'bg-brand-600 text-white shadow-sm'
                          : 'text-ink-500 hover:text-ink-900'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="detail-due" className={labelClass}>
                  Due date
                </label>
                <div className="flex gap-1.5">
                  <input
                    id="detail-due"
                    type="date"
                    value={draft.due_date}
                    onChange={(e) => set('due_date', e.target.value)}
                    className={fieldClass}
                  />
                  {draft.due_date && (
                    <button
                      type="button"
                      onClick={() => set('due_date', '')}
                      aria-label="Clear due date"
                      className="rounded-lg border border-edge bg-canvas px-2 text-ink-400 transition-colors hover:text-ink-700"
                    >
                      <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M4 4l8 8M12 4l-8 8" strokeLinecap="round" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {error && (
              <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 ring-1 ring-inset ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30">
                {error}
              </p>
            )}
          </form>

          <ActivityTimeline
            items={timeline.items}
            loading={timeline.loading}
            error={timeline.error}
            onAddComment={addComment}
            onDeleteComment={deleteComment}
          />
        </div>

        <footer className="flex items-center gap-2 border-t border-edge bg-canvas px-5 py-3">
          <button
            type="button"
            onClick={handleDelete}
            onBlur={() => setConfirmDelete(false)}
            disabled={deleting}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-60 ${
              confirmDelete
                ? 'bg-rose-600 text-white hover:bg-rose-700'
                : 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10'
            }`}
          >
            {deleting && <Spinner />}
            {confirmDelete ? 'Confirm delete' : 'Delete'}
          </button>
          <div className="ml-auto flex gap-2">
            {dirty && (
              <button
                type="button"
                onClick={() => setDraft(toDraft(task))}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-ink-700 transition-colors hover:bg-edge"
              >
                Discard
              </button>
            )}
            <button
              type="submit"
              form={FORM_ID}
              disabled={!dirty || saving}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 disabled:opacity-50"
            >
              {saving && <Spinner />}
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </footer>
      </aside>
    </>
  )
}
