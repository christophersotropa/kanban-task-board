import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import type { ColumnDef, Task, TaskStatus } from '../lib/types'
import { QuickAdd } from './QuickAdd'
import { SortableTaskCard } from './TaskCard'

interface ColumnProps {
  column: ColumnDef
  tasks: Task[]
  onQuickAdd: (status: TaskStatus, title: string) => Promise<{ error: string | null }>
  onOpenTask: (task: Task) => void
  /** True when filters hide tasks, so the empty state can say so. */
  filtered?: boolean
}

export function Column({ column, tasks, onQuickAdd, onOpenTask, filtered }: ColumnProps) {
  const { setNodeRef, isOver, active } = useDroppable({
    id: column.status,
    data: { type: 'column', status: column.status },
  })
  const dragging = Boolean(active)
  const highlighted = dragging && (isOver || tasks.some((t) => t.id === active?.id))
  const ids = tasks.map((t) => t.id)

  return (
    <section
      ref={setNodeRef}
      className={`flex max-h-full w-[82vw] shrink-0 snap-center flex-col self-start rounded-xl ring-1 transition-colors duration-150 sm:w-72 sm:snap-align-none ${
        highlighted ? 'bg-brand-50 ring-brand-200' : 'bg-column ring-ink-900/[0.04]'
      }`}
    >
      <header className="flex items-center gap-2 px-3 pt-3 pb-2">
        <span className="size-2 rounded-full" style={{ backgroundColor: column.accent }} />
        <h2 className="text-[13px] font-semibold text-ink-700">{column.title}</h2>
        <span className="ml-auto rounded-md bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-ink-500 ring-1 ring-inset ring-edge">
          {tasks.length}
        </span>
      </header>
      <div className="scrollbar-thin flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-1">
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {tasks.length === 0 ? (
            <div
              className={`flex items-center justify-center rounded-lg border border-dashed py-5 transition-colors ${
                highlighted ? 'border-brand-500/50' : 'border-edge'
              }`}
            >
              <p className={`text-xs ${highlighted ? 'text-brand-600' : 'text-ink-400'}`}>
                {dragging ? 'Drop here' : filtered ? 'No matches' : 'No tasks yet'}
              </p>
            </div>
          ) : (
            tasks.map((task) => <SortableTaskCard key={task.id} task={task} onOpen={onOpenTask} />)
          )}
        </SortableContext>
      </div>
      <QuickAdd onAdd={(title) => onQuickAdd(column.status, title)} />
    </section>
  )
}
