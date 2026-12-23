import type { ColumnDef, Task, TaskStatus } from '../lib/types'
import { TaskCard } from './TaskCard'

interface ColumnProps {
  column: ColumnDef
  tasks: Task[]
  onAddTask: (status: TaskStatus) => void
}

export function Column({ column, tasks, onAddTask }: ColumnProps) {
  return (
    <section className="flex w-72 shrink-0 flex-col rounded-xl bg-zinc-100/80 ring-1 ring-black/[0.04]">
      <header className="flex items-center gap-2 px-3 pt-3 pb-2">
        <span className="size-2 rounded-full" style={{ backgroundColor: column.accent }} />
        <h2 className="text-[13px] font-semibold text-ink-700">{column.title}</h2>
        <span className="ml-auto rounded-md bg-white px-1.5 py-0.5 text-[11px] font-medium text-ink-500 ring-1 ring-inset ring-edge">
          {tasks.length}
        </span>
      </header>
      <div className="flex min-h-24 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2">
        {tasks.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-zinc-300 py-6">
            <p className="text-xs text-ink-400">No tasks yet</p>
          </div>
        ) : (
          tasks.map((task) => <TaskCard key={task.id} task={task} />)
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
