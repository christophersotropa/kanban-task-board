import { useDraggable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import type { Task, TaskPriority } from '../lib/types'
import { dueUrgency, formatDueDate } from '../lib/format'
import { LabelChip } from './LabelChip'

const PRIORITY_STYLES: Record<TaskPriority, { label: string; className: string }> = {
  high: { label: 'High', className: 'bg-rose-50 text-rose-700 ring-rose-200' },
  normal: { label: 'Normal', className: 'bg-sky-50 text-sky-700 ring-sky-200' },
  low: { label: 'Low', className: 'bg-zinc-100 text-zinc-600 ring-zinc-200' },
}

const DUE_STYLES = {
  overdue: 'bg-rose-50 text-rose-700 ring-rose-200',
  soon: 'bg-amber-50 text-amber-700 ring-amber-200',
  later: 'bg-zinc-100 text-zinc-600 ring-zinc-200',
} as const

function DueBadge({ dueDate }: { dueDate: string }) {
  const urgency = dueUrgency(dueDate)
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${DUE_STYLES[urgency]}`}
    >
      <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="2.5" y="3.5" width="11" height="10" rx="1.5" />
        <path d="M2.5 6.5h11M5.5 2v2.5M10.5 2v2.5" />
      </svg>
      {urgency === 'overdue' ? 'Overdue · ' : ''}
      {formatDueDate(dueDate)}
    </span>
  )
}

interface TaskCardProps {
  task: Task
  /** Visual variant: the floating copy rendered in the DragOverlay. */
  overlay?: boolean
}

/** Pure presentational card. */
export function TaskCard({ task, overlay = false }: TaskCardProps) {
  const priority = PRIORITY_STYLES[task.priority]
  return (
    <article
      className={`rounded-lg border bg-canvas p-3 transition-shadow duration-150 ${
        overlay
          ? 'rotate-[1.5deg] cursor-grabbing border-brand-200 shadow-xl ring-2 ring-brand-100'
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
      <h3 className="text-[13px] leading-snug font-medium text-ink-900">{task.title}</h3>
      {task.description && (
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-500">{task.description}</p>
      )}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span
          className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${priority.className}`}
        >
          {priority.label}
        </span>
        {task.due_date && <DueBadge dueDate={task.due_date} />}
      </div>
    </article>
  )
}

interface DraggableTaskCardProps {
  task: Task
  onOpen: (task: Task) => void
}

/**
 * Card wired to dnd-kit; the original fades to a placeholder while dragging.
 * A plain click (no movement past the sensor threshold) opens the task.
 */
export function DraggableTaskCard({ task, onOpen }: DraggableTaskCardProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: { task },
  })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform) }}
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
      <TaskCard task={task} />
    </div>
  )
}
