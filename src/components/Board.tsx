import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  rectIntersection,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type Over,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable'
import { useState } from 'react'
import type { ColumnPatch } from '../hooks/useColumns'
import { between } from '../lib/position'
import type { BoardColumn, Task } from '../lib/types'
import { AddColumn } from './AddColumn'
import { Column, ColumnOverlay } from './Column'
import { TaskCard } from './TaskCard'

interface BoardProps {
  columns: BoardColumn[]
  tasks: Task[]
  onQuickAdd: (columnId: string, title: string) => Promise<{ error: string | null }>
  onMoveTask: (taskId: string, columnId: string, position: number) => void
  onDeleteTask: (taskId: string) => void
  onOpenTask: (task: Task) => void
  onAddColumn: (title: string) => Promise<{ error: string | null }>
  onMoveColumn: (columnId: string, position: number) => void
  onUpdateColumn: (columnId: string, patch: ColumnPatch) => void
  onDeleteColumn: (column: BoardColumn) => void
  filtered?: boolean
}

const TRASH_ID = 'trash'

/**
 * Columns only collide with other columns, judged by horizontal distance. Cards prefer the trash, then
 * whatever is under the pointer, then overlap (keyboard drags, never trash).
 */
const collisionDetection: CollisionDetection = (args) => {
  if (args.active.data.current?.type === 'column') {
    const columns = args.droppableContainers.filter((c) => c.data.current?.type === 'column')
    const x = args.pointerCoordinates?.x
    if (x === undefined) return closestCenter({ ...args, droppableContainers: columns })
    // Only the pointer's horizontal position matters, so columns of different
    // heights swap at the same point and the order never flickers.
    let best: { id: (typeof columns)[number]['id']; distance: number } | null = null
    for (const column of columns) {
      const rect = args.droppableRects.get(column.id)
      if (!rect) continue
      const distance = Math.abs(x - (rect.left + rect.width / 2))
      if (!best || distance < best.distance) best = { id: column.id, distance }
    }
    return best ? [{ id: best.id }] : []
  }
  const within = pointerWithin(args)
  const trash = within.find((c) => c.id === TRASH_ID)
  if (trash) return [trash]
  if (within.length > 0) return within
  return rectIntersection({
    ...args,
    droppableContainers: args.droppableContainers.filter((c) => c.id !== TRASH_ID),
  })
}

/** Which column an `over` target belongs to (a column itself or a card in one). */
function columnOf(over: Over | null, list: Task[]): string | undefined {
  if (!over) return undefined
  const data = over.data.current
  if (data?.type === 'column') return data.columnId as string
  return list.find((t) => t.id === over.id)?.column_id
}

/** Drop target that slides into view at the bottom while a card is dragged. */
function TrashZone({ visible }: { visible: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: TRASH_ID, data: { type: 'trash' } })
  return (
    // Fades rather than slides: dnd-kit measures the box once when the drag starts.
    <div
      ref={setNodeRef}
      aria-hidden={!visible}
      className={`pointer-events-none fixed bottom-5 left-1/2 z-40 flex w-64 -translate-x-1/2 items-center justify-center gap-2 rounded-xl border border-dashed py-3.5 text-xs font-semibold transition-[opacity,background-color,color,border-color] duration-200 ${
        visible ? 'opacity-100' : 'opacity-0'
      } ${
        isOver
          ? 'border-rose-600 bg-rose-600 text-white shadow-xl'
          : 'border-rose-400 bg-canvas text-rose-600 shadow-lg dark:text-rose-400'
      }`}
    >
      <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path
          d="M2.5 4.5h11M6 4.5V3a.5.5 0 0 1 .5-.5h3a.5.5 0 0 1 .5.5v1.5M4 4.5l.6 8.1a1 1 0 0 0 1 .9h4.8a1 1 0 0 0 1-.9l.6-8.1M6.75 7v4M9.25 7v4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {isOver ? 'Release to delete' : 'Drag here to delete'}
    </div>
  )
}

export function Board({
  columns,
  tasks,
  onQuickAdd,
  onMoveTask,
  onDeleteTask,
  onOpenTask,
  onAddColumn,
  onMoveColumn,
  onUpdateColumn,
  onDeleteColumn,
  filtered,
}: BoardProps) {
  const [activeTask, setActiveTask] = useState<Task | null>(null)
  const [activeColumnId, setActiveColumnId] = useState<string | null>(null)
  const [overTrash, setOverTrash] = useState(false)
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

  function reset() {
    setActiveTask(null)
    setActiveColumnId(null)
    setOverTrash(false)
    setDraft(null)
  }

  function handleDragStart(event: DragStartEvent) {
    if (event.active.data.current?.type === 'column') {
      setActiveColumnId(String(event.active.id))
      return
    }
    const task = tasks.find((t) => t.id === event.active.id) ?? null
    setActiveTask(task)
    setDraft(tasks)
  }

  /** Move the dragged card into the hovered column so the placeholder follows the pointer. */
  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event
    if (active.data.current?.type === 'column') return
    setOverTrash(over?.id === TRASH_ID)
    if (over?.id === TRASH_ID) return

    const current = draft ?? tasks
    const dragged = current.find((t) => t.id === active.id)
    const target = columnOf(over, current)
    if (!dragged || !over || !target || dragged.column_id === target) return

    const rest = current.filter((t) => t.id !== dragged.id)
    const moved = { ...dragged, column_id: target }
    if (over.data.current?.type === 'card') {
      const index = rest.findIndex((t) => t.id === over.id)
      rest.splice(index, 0, moved)
    } else {
      let last = -1
      rest.forEach((t, i) => {
        if (t.column_id === target) last = i
      })
      rest.splice(last + 1, 0, moved)
    }
    setDraft(rest)
  }

  function handleColumnDrop(event: DragEndEvent) {
    const { active, over } = event
    if (!over || over.id === active.id) return
    const from = columns.findIndex((c) => c.id === active.id)
    const to = columns.findIndex((c) => c.id === over.id)
    if (from === -1 || to === -1) return
    const ordered = arrayMove(columns, from, to)
    onMoveColumn(columns[from].id, between(ordered[to - 1]?.position, ordered[to + 1]?.position))
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (active.data.current?.type === 'column') {
      reset()
      handleColumnDrop(event)
      return
    }
    const current = draft ?? tasks
    reset()

    const dragged = current.find((t) => t.id === active.id)
    const original = tasks.find((t) => t.id === active.id)
    if (!dragged || !original || !over) return

    if (over.id === TRASH_ID) {
      onDeleteTask(original.id)
      return
    }

    // Everything in the dragged card's (possibly new) column, in display order.
    const column = current.filter((t) => t.column_id === dragged.column_id)
    const from = column.findIndex((t) => t.id === dragged.id)
    let to = from
    if (over.data.current?.type === 'card' && over.id !== active.id) {
      const overIndex = column.findIndex((t) => t.id === over.id)
      if (overIndex !== -1) to = overIndex
    }
    const ordered = arrayMove(column, from, to)
    const index = ordered.findIndex((t) => t.id === dragged.id)

    const columnChanged = original.column_id !== dragged.column_id
    if (!columnChanged && from === to) return

    const position = between(ordered[index - 1]?.position, ordered[index + 1]?.position)
    onMoveTask(dragged.id, dragged.column_id, position)
  }

  const activeColumn = columns.find((c) => c.id === activeColumnId)
  const doneColumnIds = new Set(columns.filter((c) => c.is_done).map((c) => c.id))

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={reset}
    >
      <main className="flex min-h-0 flex-1 snap-x snap-mandatory items-start gap-3 overflow-x-auto p-4 sm:snap-none sm:p-5">
        <SortableContext items={columns.map((c) => c.id)} strategy={horizontalListSortingStrategy}>
          {columns.map((column) => (
            <Column
              key={column.id}
              column={column}
              tasks={list.filter((t) => t.column_id === column.id)}
              canDelete={columns.length > 1}
              onQuickAdd={onQuickAdd}
              onOpenTask={onOpenTask}
              onUpdate={onUpdateColumn}
              onDelete={onDeleteColumn}
              filtered={filtered}
            />
          ))}
        </SortableContext>
        <AddColumn onAdd={onAddColumn} />
      </main>
      <TrashZone visible={activeTask !== null} />
      <DragOverlay dropAnimation={{ duration: 220, easing: 'cubic-bezier(0.2, 0, 0, 1)' }}>
        {activeColumn ? (
          <ColumnOverlay
            column={activeColumn}
            tasks={tasks.filter((t) => t.column_id === activeColumn.id)}
          />
        ) : activeTask ? (
          <div className={`w-72 px-2 transition-[opacity,scale] duration-150 ${overTrash ? 'scale-90 opacity-60' : ''}`}>
            <TaskCard task={activeTask} done={doneColumnIds.has(activeTask.column_id)} overlay />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
