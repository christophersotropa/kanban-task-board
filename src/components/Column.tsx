import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useEffect, useRef, useState } from 'react'
import type { ColumnPatch } from '../hooks/useColumns'
import type { BoardColumn, Task } from '../lib/types'
import { QuickAdd } from './QuickAdd'
import { SortableTaskCard, TaskCard } from './TaskCard'

interface ColumnProps {
  column: BoardColumn
  tasks: Task[]
  /** False for the last remaining column, which can't be deleted. */
  canDelete: boolean
  onQuickAdd: (columnId: string, title: string) => Promise<{ error: string | null }>
  onOpenTask: (task: Task) => void
  onUpdate: (columnId: string, patch: ColumnPatch) => void
  onDelete: (column: BoardColumn) => void
  /** True when filters hide tasks, so the empty state can say so. */
  filtered?: boolean
}

/** Siblings glide aside on the same curve the dragged column settles with. */
const SLIDE = { duration: 260, easing: 'cubic-bezier(0.2, 0, 0, 1)' }

const menuItemClass =
  'flex w-full items-center rounded-md px-2 py-1.5 text-left text-xs font-medium transition-colors'

export function Column({
  column,
  tasks,
  canDelete,
  onQuickAdd,
  onOpenTask,
  onUpdate,
  onDelete,
  filtered,
}: ColumnProps) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(column.title)
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  // The column is a sortable item (dragged by its header) and, through the
  // same hook, the drop target for cards.
  const { attributes, listeners, setNodeRef, transform, transition, isDragging, isOver, active } =
    useSortable({
      id: column.id,
      data: { type: 'column', columnId: column.id },
      disabled: editing,
      transition: SLIDE,
    })
  const draggingCard = active?.data.current?.type === 'card'
  const highlighted = draggingCard && (isOver || tasks.some((t) => t.id === active?.id))
  const ids = tasks.map((t) => t.id)

  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) closeMenu()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu()
    }
    // Capture phase: the menu wrapper stops pointerdown from bubbling (so it
    // can't start a column drag), which would otherwise hide it from here.
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  function closeMenu() {
    setMenuOpen(false)
    setConfirmDelete(false)
  }

  function startRename() {
    closeMenu()
    setTitle(column.title)
    setEditing(true)
  }

  function commitRename() {
    const trimmed = title.trim()
    setEditing(false)
    if (trimmed && trimmed !== column.title) onUpdate(column.id, { title: trimmed })
  }

  return (
    <section
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`relative flex max-h-full w-[82vw] shrink-0 snap-center flex-col self-start rounded-xl ring-1 transition-colors duration-150 sm:w-72 sm:snap-align-none ${
        highlighted ? 'bg-brand-50 ring-brand-200' : 'bg-column ring-ink-900/[0.04]'
      } ${
        // The lifted copy follows the pointer (see ColumnOverlay); what stays
        // behind is an empty outline marking where the column will land.
        isDragging ? 'bg-brand-50! ring-2! ring-brand-500/50! [&>*]:invisible' : ''
      }`}
    >
      <header
        {...(editing ? {} : listeners)}
        {...attributes}
        aria-label={`${column.title} column. Press space to reorder.`}
        className={`flex touch-none items-center gap-2 rounded-t-xl px-3 pt-3 pb-2 outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
          editing ? '' : isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: column.color }} />
        {editing ? (
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onFocus={(e) => e.target.select()}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename()
              else if (e.key === 'Escape') setEditing(false)
            }}
            maxLength={60}
            aria-label="Column name"
            className="-my-1 min-w-0 flex-1 rounded-md border border-brand-500 bg-canvas px-1.5 py-0.5 text-[13px] font-semibold text-ink-900 outline-none ring-2 ring-brand-100"
          />
        ) : (
          <h2
            onDoubleClick={startRename}
            title="Double-click to rename"
            className="min-w-0 truncate text-[13px] font-semibold text-ink-700"
          >
            {column.title}
          </h2>
        )}
        {column.is_done && !editing && (
          <svg
            viewBox="0 0 16 16"
            className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
          >
            <title>Tasks here count as done</title>
            <path d="M3.5 8.5l3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
        <span className="ml-auto rounded-md bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-ink-500 ring-1 ring-inset ring-edge">
          {tasks.length}
        </span>
        <div ref={menuRef} className="relative -mr-1" onPointerDown={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => (menuOpen ? closeMenu() : setMenuOpen(true))}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label={`${column.title} column options`}
            className="rounded-md p-1 text-ink-400 transition-colors hover:bg-ink-900/[0.06] hover:text-ink-900"
          >
            <svg viewBox="0 0 16 16" className="size-3.5" fill="currentColor">
              <circle cx="3.5" cy="8" r="1.25" />
              <circle cx="8" cy="8" r="1.25" />
              <circle cx="12.5" cy="8" r="1.25" />
            </svg>
          </button>
          {menuOpen && (
            <div
              role="menu"
              className="absolute top-full right-0 z-20 mt-1 w-48 cursor-default rounded-lg border border-edge bg-canvas p-1 shadow-xl"
            >
              <button
                type="button"
                role="menuitem"
                onClick={startRename}
                className={`${menuItemClass} text-ink-700 hover:bg-edge/70`}
              >
                Rename
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeMenu()
                  onUpdate(column.id, { is_done: !column.is_done })
                }}
                className={`${menuItemClass} text-ink-700 hover:bg-edge/70`}
              >
                {column.is_done ? 'Stop counting as done' : 'Count tasks here as done'}
              </button>
              {canDelete && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    if (!confirmDelete) {
                      setConfirmDelete(true)
                      return
                    }
                    closeMenu()
                    onDelete(column)
                  }}
                  className={`${menuItemClass} ${
                    confirmDelete
                      ? 'bg-rose-600 text-white hover:bg-rose-700'
                      : 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10'
                  }`}
                >
                  {confirmDelete ? 'Delete column and its tasks?' : 'Delete column'}
                </button>
              )}
            </div>
          )}
        </div>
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
                {draggingCard ? 'Drop here' : filtered ? 'No matches' : 'No tasks yet'}
              </p>
            </div>
          ) : (
            tasks.map((task) => (
              <SortableTaskCard key={task.id} task={task} done={column.is_done} onOpen={onOpenTask} />
            ))
          )}
        </SortableContext>
      </div>
      <QuickAdd onAdd={(title) => onQuickAdd(column.id, title)} />
    </section>
  )
}

/** Static copy of a column shown under the pointer while it is being dragged. */
export function ColumnOverlay({ column, tasks }: { column: BoardColumn; tasks: Task[] }) {
  return (
    <section className="flex max-h-[80vh] w-full cursor-grabbing flex-col overflow-hidden rounded-xl bg-column opacity-95 shadow-2xl ring-2 ring-brand-500/60">
      <header className="flex items-center gap-2 px-3 pt-3 pb-2">
        <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: column.color }} />
        <h2 className="min-w-0 truncate text-[13px] font-semibold text-ink-700">{column.title}</h2>
        <span className="ml-auto rounded-md bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-ink-500 ring-1 ring-inset ring-edge">
          {tasks.length}
        </span>
      </header>
      <div className="flex min-h-0 flex-col gap-2 overflow-hidden px-2 pb-3">
        {tasks.map((task) => (
          <TaskCard key={task.id} task={task} done={column.is_done} />
        ))}
      </div>
    </section>
  )
}
