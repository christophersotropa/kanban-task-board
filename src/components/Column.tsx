import { useDroppable } from '@dnd-kit/core'
import type { ColumnDef, Task, TaskStatus } from '../lib/types'
import { DraggableTaskCard } from './TaskCard'

interface ColumnProps {
  column: ColumnDef
  tasks: Task[]
  onAddTask: (status: TaskStatus) => void
  onOpenTask: (task: Task) => void
  /** True when filters hide tasks, so the empty state can say so. */
  filtered?: boolean
}

export function Column({ column, tasks, onAddTask, onOpenTask, filtered }: ColumnProps) {
  const { setNodeRef, isOver, active } = useDroppable({ id: column.status })
  const activeTask = active?.data.current?.task as Task | undefined
  const isValidTarget = Boolean(activeTask && activeTask.status !== column.status)
  const highlighted = isOver && isValidTarget

  return (
    <section
      ref={setNodeRef}
      className={`flex w-72 shrink-0 flex-col rounded-xl ring-1 transition-colors duration-150 ${
        highlighted ? 'bg-brand-50 ring-brand-200' : 'bg-zinc-100/80 ring-black/[0.04]'
      }`}
    >
      <header className="flex items-center gap-2 px-3 pt-3 pb-2">
        <span className="size-2 rounded-full" style={{ backgroundColor: column.accent }} />
        <h2 className="text-[13px] font-semibold text-ink-700">{column.title}</h2>
        <span className="ml-auto rounded-md bg-white px-1.5 py-0.5 text-[11px] font-medium text-ink-500 ring-1 ring-inset ring-edge">
          {tasks.length}
        </span>
      </header>
      <div className="flex min-h-24 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2">
        {tasks.length === 0 ? (
          <div
            className={`flex flex-1 items-center justify-center rounded-lg border border-dashed py-6 transition-colors ${
              highlighted ? 'border-brand-300' : 'border-zinc-300'
            }`}
          >
            <p className={`text-xs ${highlighted ? 'text-brand-600' : 'text-ink-400'}`}>
              {highlighted ? 'Drop here' : filtered ? 'No matches' : 'No tasks yet'}
            </p>
          </div>
        ) : (
          tasks.map((task) => <DraggableTaskCard key={task.id} task={task} onOpen={onOpenTask} />)
        )}
      </div>
      <button
        type="button"
        onClick={() => onAddTask(column.status)}
        className="mx-2 mb-2 flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs font-medium text-ink-500 transition-colors hover:bg-white hover:text-ink-700"
      >
        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M8 3.5v9M3.5 8h9" strokeLinecap="round" />
        </svg>
        Add task
      </button>
    </section>
  )
}
