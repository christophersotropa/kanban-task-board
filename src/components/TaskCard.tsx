import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { commentCount, type Task, type TaskPriority } from '../lib/types'
import { dueUrgency, formatDueDate } from '../lib/format'
import { AvatarStack } from './Avatar'
import { LabelChip } from './LabelChip'

const PRIORITY_STYLES: Record<TaskPriority, { label: string; className: string }> = {
  high: {
    label: 'High',
    className: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30',
  },
  normal: {
    label: 'Normal',
    className: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/30',
  },
  low: { label: 'Low', className: 'bg-edge/60 text-ink-500 ring-edge' },
}

const DUE_STYLES = {
  overdue: 'bg-rose-600 text-white ring-rose-600',
  soon: 'bg-amber-100 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30',
  later: 'bg-edge/60 text-ink-500 ring-edge',
} as const

const badgeClass = 'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset'

function DueBadge({ dueDate, done }: { dueDate: string; done: boolean }) {
  const urgency = done ? 'later' : dueUrgency(dueDate)
  const style = done
    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30'
    : DUE_STYLES[urgency]
  return (
    <span
      className={`${badgeClass} ${style}`}
      title={urgency === 'overdue' ? 'Overdue' : urgency === 'soon' ? 'Due soon' : 'Due date'}
    >
      {done ? (
        <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M3.5 8.5l3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="8" cy="8" r="5.5" />
          <path d="M8 5v3l2 1.5" strokeLinecap="round" />
        </svg>
      )}
      {formatDueDate(dueDate)}
    </span>
  )
}

interface TaskCardProps {
  task: Task
  /** The task sits in a column that counts as done. */
  done?: boolean
  /** Visual variant: the floating copy rendered in the DragOverlay. */
  overlay?: boolean
}

/** Pure presentational card, Trello-style: labels, title, badge row. */
export function TaskCard({ task, done = false, overlay = false }: TaskCardProps) {
  const priority = PRIORITY_STYLES[task.priority]
  const comments = commentCount(task)
  return (
    <article
      className={`group relative rounded-lg border bg-canvas px-3 py-2.5 transition-shadow duration-150 ${
        overlay
          ? 'rotate-[2deg] cursor-grabbing border-brand-200 shadow-xl ring-2 ring-brand-100'
          : 'cursor-grab border-edge shadow-card hover:shadow-card-hover'
      }`}
    >
      {task.labels.length > 0 && (
        <div className="mb-1.5 flex flex-wrap gap-1">
          {task.labels.map((label) => (
            <LabelChip key={label.id} label={label} />
          ))}
        </div>
      )}
      <h3
        className={`pr-5 text-[13px] leading-snug font-medium ${
          done ? 'text-ink-500 line-through decoration-ink-400/60' : 'text-ink-900'
        }`}
      >
        {task.title}
      </h3>
      {!overlay && (
        <span
          aria-hidden
          className="absolute top-2 right-2 rounded-md p-1 text-ink-400 opacity-0 transition-opacity group-hover:opacity-100"
        >
          <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M11.3 2.7a1.5 1.5 0 0 1 2 2L5.5 12.5 2.5 13.5l1-3z" strokeLinejoin="round" />
          </svg>
        </span>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {task.due_date && <DueBadge dueDate={task.due_date} done={done} />}
        {task.description && (
          <span className="inline-flex items-center text-ink-400" title="Has a description">
            <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M3 4.5h10M3 8h10M3 11.5h6" strokeLinecap="round" />
            </svg>
          </span>
        )}
        {comments > 0 && (
          <span
            className="inline-flex items-center gap-0.5 text-[11px] text-ink-400"
            title={`${comments} comment${comments === 1 ? '' : 's'}`}
          >
            <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M2.5 4.5A1.5 1.5 0 0 1 4 3h8a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 12 11H7l-3 2.5V11h0A1.5 1.5 0 0 1 2.5 9.5z" strokeLinejoin="round" />
            </svg>
            {comments}
          </span>
        )}
        <span className={`${badgeClass} ${priority.className}`}>{priority.label}</span>
        <span className="ml-auto">
          <AvatarStack members={task.assignees} />
        </span>
      </div>
    </article>
  )
}

interface SortableTaskCardProps {
  task: Task
  done?: boolean
  onOpen: (task: Task) => void
}

/**
 * Card wired to dnd-kit's sortable list; siblings slide apart to make room and
 * the original fades to a placeholder while dragging. A plain click (no
 * movement past the sensor threshold) opens the task.
 */
export function SortableTaskCard({ task, done, onOpen }: SortableTaskCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: 'card', task },
  })
  return (
    <div
      ref={setNodeRef}
      data-task-id={task.id}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...listeners}
      {...attributes}
      onClick={() => onOpen(task)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onOpen(task)
      }}
      className={`touch-none rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
        isDragging ? 'opacity-30' : ''
      }`}
    >
      <TaskCard task={task} done={done} />
    </div>
  )
}
