import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type Over,
} from '@dnd-kit/core'
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { useState } from 'react'
import { between } from '../lib/position'
import { COLUMNS, type Task, type TaskStatus } from '../lib/types'
import { Column } from './Column'
import { TaskCard } from './TaskCard'

interface BoardProps {
  tasks: Task[]
  onQuickAdd: (status: TaskStatus, title: string) => Promise<{ error: string | null }>
  onMoveTask: (taskId: string, status: TaskStatus, position: number) => void
  onOpenTask: (task: Task) => void
  filtered?: boolean
}

/** Prefer whatever is under the pointer; fall back to overlap for keyboard drags. */
const collisionDetection: CollisionDetection = (args) => {
  const within = pointerWithin(args)
  return within.length > 0 ? within : rectIntersection(args)
}

/** Which column an `over` target belongs to (a column itself or a card in one). */
function columnOf(over: Over | null, list: Task[]): TaskStatus | undefined {
  if (!over) return undefined
  const data = over.data.current
  if (data?.type === 'column') return data.status as TaskStatus
  return list.find((t) => t.id === over.id)?.status
}

export function Board({ tasks, onQuickAdd, onMoveTask, onOpenTask, filtered }: BoardProps) {
  const [activeTask, setActiveTask] = useState<Task | null>(null)
  // While dragging, a local copy of the list lets the card preview its new
  // column before anything is saved. Null when idle.
  const [draft, setDraft] = useState<Task[] | null>(null)
  const list = draft ?? tasks

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    // Space starts a keyboard drag; Enter is left free to open the task.
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] },
    }),
  )

  function handleDragStart(event: DragStartEvent) {
    const task = tasks.find((t) => t.id === event.active.id) ?? null
    setActiveTask(task)
    setDraft(tasks)
  }

  /** Move the dragged card into the hovered column so the placeholder follows the pointer. */
  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event
    const current = draft ?? tasks
    const dragged = current.find((t) => t.id === active.id)
    const target = columnOf(over, current)
    if (!dragged || !over || !target || dragged.status === target) return

    const rest = current.filter((t) => t.id !== dragged.id)
    const moved = { ...dragged, status: target }
    if (over.data.current?.type === 'card') {
      const index = rest.findIndex((t) => t.id === over.id)
      rest.splice(index, 0, moved)
    } else {
      let last = -1
      rest.forEach((t, i) => {
        if (t.status === target) last = i
      })
      rest.splice(last + 1, 0, moved)
    }
    setDraft(rest)
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    const current = draft ?? tasks
    setActiveTask(null)
    setDraft(null)

    const dragged = current.find((t) => t.id === active.id)
    const original = tasks.find((t) => t.id === active.id)
    if (!dragged || !original || !over) return

    // Everything in the dragged card's (possibly new) column, in display order.
    const column = current.filter((t) => t.status === dragged.status)
    const from = column.findIndex((t) => t.id === dragged.id)
    let to = from
    if (over.data.current?.type === 'card' && over.id !== active.id) {
      const overIndex = column.findIndex((t) => t.id === over.id)
      if (overIndex !== -1) to = overIndex
    }
    const ordered = arrayMove(column, from, to)
    const index = ordered.findIndex((t) => t.id === dragged.id)

    const statusChanged = original.status !== dragged.status
    if (!statusChanged && from === to) return

    const position = between(ordered[index - 1]?.position, ordered[index + 1]?.position)
    onMoveTask(dragged.id, dragged.status, position)
  }

  function handleDragCancel() {
    setActiveTask(null)
    setDraft(null)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <main className="flex min-h-0 flex-1 snap-x snap-mandatory items-start gap-3 overflow-x-auto p-4 sm:snap-none sm:p-5">
        {COLUMNS.map((column) => (
          <Column
            key={column.status}
            column={column}
            tasks={list.filter((t) => t.status === column.status)}
            onQuickAdd={onQuickAdd}
            onOpenTask={onOpenTask}
            filtered={filtered}
          />
        ))}
      </main>
      <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)' }}>
        {activeTask ? (
          <div className="w-72 px-2">
            <TaskCard task={activeTask} overlay />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
