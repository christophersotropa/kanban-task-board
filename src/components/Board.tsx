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
  type DragStartEvent,
} from '@dnd-kit/core'
import { useState } from 'react'
import { COLUMNS, type Task, type TaskStatus } from '../lib/types'
import { Column } from './Column'
import { TaskCard } from './TaskCard'

interface BoardProps {
  tasks: Task[]
  onAddTask: (status: TaskStatus) => void
  onMoveTask: (taskId: string, status: TaskStatus) => void
  onOpenTask: (task: Task) => void
  filtered?: boolean
}

/** Prefer the column under the pointer; fall back to overlap for keyboard drags. */
const collisionDetection: CollisionDetection = (args) => {
  const within = pointerWithin(args)
  return within.length > 0 ? within : rectIntersection(args)
}

export function Board({ tasks, onAddTask, onMoveTask, onOpenTask, filtered }: BoardProps) {
  const [activeTask, setActiveTask] = useState<Task | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    // Space starts a keyboard drag; Enter is left free to open the task.
    useSensor(KeyboardSensor, {
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] },
    }),
  )

  function handleDragStart(event: DragStartEvent) {
    setActiveTask((event.active.data.current?.task as Task) ?? null)
  }

  function handleDragEnd(event: DragEndEvent) {
    const task = event.active.data.current?.task as Task | undefined
    const target = event.over?.id as TaskStatus | undefined
    setActiveTask(null)
    if (!task || !target || target === task.status) return
    onMoveTask(task.id, target)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveTask(null)}
    >
      <main className="flex flex-1 gap-3 overflow-x-auto p-4 sm:p-5">
        {COLUMNS.map((column) => (
          <Column
            key={column.status}
            column={column}
            tasks={tasks.filter((t) => t.status === column.status)}
            onAddTask={onAddTask}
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
