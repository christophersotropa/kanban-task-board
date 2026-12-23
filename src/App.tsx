import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Board } from './components/Board'
import { Celebration } from './components/Celebration'
import { BoardSkeleton, ErrorState, SetupState } from './components/BoardStates'
import { Header, type BoardStats } from './components/Header'
import { NewTaskDialog } from './components/NewTaskDialog'
import { TaskDetailPanel } from './components/TaskDetailPanel'
import { Toast, type ToastMessage } from './components/Toast'
import { Toolbar } from './components/Toolbar'
import { useColumns, type ColumnPatch } from './hooks/useColumns'
import { useGuestSession } from './hooks/useGuestSession'
import { useLabels } from './hooks/useLabels'
import { useMembers } from './hooks/useMembers'
import { useTasks, type TaskPatch } from './hooks/useTasks'
import { useTheme, type Theme } from './hooks/useTheme'
import { EMPTY_FILTERS, hasActiveFilters, matchesFilters, without, type Filters } from './lib/filters'
import { dueUrgency } from './lib/format'
import { positionAtEnd } from './lib/position'
import { isSupabaseConfigured } from './lib/supabase'
import type { BoardColumn, Label, Member, Task } from './lib/types'

const NO_STATS: BoardStats = { total: 0, done: 0, overdue: 0 }
/** How long a trashed card can be restored; a little under the toast's lifetime. */
const UNDO_MS = 4400

export default function App() {
  const { theme, toggle } = useTheme()
  if (!isSupabaseConfigured) {
    return (
      <div className="flex h-full flex-col">
        <Header stats={NO_STATS} theme={theme} onToggleTheme={toggle} />
        <SetupState />
      </div>
    )
  }
  return <ConnectedApp theme={theme} onToggleTheme={toggle} />
}

interface ConnectedAppProps {
  theme: Theme
  onToggleTheme: () => void
}

function ConnectedApp({ theme, onToggleTheme }: ConnectedAppProps) {
  const session = useGuestSession()
  const {
    tasks,
    loading,
    error,
    reload,
    createTask,
    updateTask,
    moveTask,
    setTaskLabels,
    setTaskAssignees,
    stripRelated,
    dropColumnTasks,
    adjustCommentCount,
    deleteTask,
  } = useTasks(session.userId)
  const board = useColumns(session.userId)
  const { columns } = board
  const { labels, createLabel, deleteLabel } = useLabels(session.userId)
  const { members, createMember, deleteMember } = useMembers(session.userId)

  const [dialogOpen, setDialogOpen] = useState(false)
  // Which card is mid-celebration; `key` restarts the burst if it repeats.
  const [celebration, setCelebration] = useState<{ taskId: string; key: number } | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  // A card dropped on the trash is only hidden at first; the real delete runs
  // when the undo window closes, so Undo restores it with nothing lost.
  const [trashedId, setTrashedId] = useState<string | null>(null)
  const trashTimer = useRef<number | undefined>(undefined)

  const closeDialog = () => setDialogOpen(false)
  const endCelebration = useCallback(() => setCelebration(null), [])
  const openTask = useCallback((task: Task) => setSelectedId(task.id), [])
  const closeTask = useCallback(() => setSelectedId(null), [])
  const dismissToast = useCallback(() => setToast(null), [])
  const showError = (text: string) => setToast({ id: Date.now(), text })

  const doneColumnIds = useMemo(
    () => new Set(columns.filter((c) => c.is_done).map((c) => c.id)),
    [columns],
  )

  const quickAdd = useCallback(
    (columnId: string, title: string) =>
      createTask({ title, priority: 'normal', column_id: columnId }),
    [createTask],
  )

  /** A small burst around the card when it enters a done column from elsewhere. */
  function celebrateIfCompleted(taskId: string, toColumnId: string) {
    const task = tasks.find((t) => t.id === taskId)
    if (task && !doneColumnIds.has(task.column_id) && doneColumnIds.has(toColumnId)) {
      setCelebration({ taskId, key: Date.now() })
    }
  }

  async function handleMoveTask(taskId: string, columnId: string, position: number) {
    celebrateIfCompleted(taskId, columnId)
    const result = await moveTask(taskId, columnId, position)
    if (result.error) showError(`Couldn't move the task — ${result.error}`)
  }

  /** Saves from the detail panel; a column change lands at the bottom of the new column. */
  function handleSaveTask(taskId: string, patch: TaskPatch) {
    if (patch.column_id === undefined) return updateTask(taskId, patch)
    celebrateIfCompleted(taskId, patch.column_id)
    const position = positionAtEnd(tasks.filter((t) => t.column_id === patch.column_id))
    return updateTask(taskId, { ...patch, position })
  }

  async function commitTrash(taskId: string) {
    window.clearTimeout(trashTimer.current)
    const result = await deleteTask(taskId)
    setTrashedId((current) => (current === taskId ? null : current))
    if (result.error) showError(`Couldn't delete the task — ${result.error}`)
  }

  function undoTrash() {
    window.clearTimeout(trashTimer.current)
    setTrashedId(null)
    setToast(null)
  }

  function handleTrashTask(taskId: string) {
    // Only one undo at a time: trashing again finalises the previous one.
    if (trashedId) void commitTrash(trashedId)
    const title = tasks.find((t) => t.id === taskId)?.title ?? 'Task'
    setTrashedId(taskId)
    setToast({
      id: Date.now(),
      tone: 'info',
      text: `Deleted “${title.length > 40 ? `${title.slice(0, 40)}…` : title}”`,
      action: { label: 'Undo', onClick: undoTrash },
    })
    trashTimer.current = window.setTimeout(() => void commitTrash(taskId), UNDO_MS)
  }

  // Closing or reloading the tab inside the undo window still deletes the card.
  useEffect(() => {
    if (!trashedId) return
    const flush = () => void deleteTask(trashedId)
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [trashedId, deleteTask])

  async function handleUpdateColumn(columnId: string, patch: ColumnPatch) {
    const result = await board.updateColumn(columnId, patch)
    if (result.error) showError(`Couldn't update the column — ${result.error}`)
  }

  async function handleDeleteColumn(column: BoardColumn) {
    const result = await board.deleteColumn(column.id)
    if (result.error) {
      showError(`Couldn't delete ${column.title} — ${result.error}`)
      return
    }
    dropColumnTasks(column.id)
  }

  async function handleDeleteLabel(label: Label) {
    const result = await deleteLabel(label.id)
    if (result.error) {
      showError(`Couldn't delete the label — ${result.error}`)
      return
    }
    stripRelated('labels', label.id)
    setFilters((f) => ({ ...f, labelIds: without(f.labelIds, label.id) }))
  }

  async function handleDeleteMember(member: Member) {
    const result = await deleteMember(member.id)
    if (result.error) {
      showError(`Couldn't remove ${member.name} — ${result.error}`)
      return
    }
    stripRelated('assignees', member.id)
    setFilters((f) => ({ ...f, memberIds: without(f.memberIds, member.id) }))
  }

  // What the board shows: everything except a card waiting out its undo window.
  const boardTasks = useMemo(
    () => (trashedId ? tasks.filter((t) => t.id !== trashedId) : tasks),
    [tasks, trashedId],
  )

  const stats = useMemo<BoardStats>(
    () => ({
      total: boardTasks.length,
      done: boardTasks.filter((t) => doneColumnIds.has(t.column_id)).length,
      overdue: boardTasks.filter(
        (t) =>
          !doneColumnIds.has(t.column_id) && t.due_date && dueUrgency(t.due_date) === 'overdue',
      ).length,
    }),
    [boardTasks, doneColumnIds],
  )

  const filtered = hasActiveFilters(filters)
  const visibleTasks = useMemo(
    () => (filtered ? boardTasks.filter((t) => matchesFilters(t, filters)) : boardTasks),
    [boardTasks, filters, filtered],
  )

  const loadError = error ?? board.error
  const ready = session.status === 'ready' && !loading && !board.loading && !loadError
  // Derived from the list so the panel always reflects the latest saved state.
  const selectedTask = tasks.find((t) => t.id === selectedId) ?? null

  return (
    <div className="flex h-full flex-col">
      <Header
        stats={stats}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onNewTask={ready && columns.length > 0 ? () => setDialogOpen(true) : undefined}
      />

      {session.status === 'error' ? (
        <ErrorState
          title="Couldn't start a guest session"
          message={session.error}
          onRetry={() => window.location.reload()}
        />
      ) : session.status === 'loading' || board.loading || (loading && tasks.length === 0) ? (
        <BoardSkeleton />
      ) : loadError ? (
        <ErrorState
          title="Couldn't load your board"
          message={loadError}
          onRetry={() => (board.error ? window.location.reload() : void reload())}
          retrying={loading}
        />
      ) : (
        <>
          <Toolbar
            filters={filters}
            onChange={setFilters}
            labels={labels}
            members={members}
            onCreateMember={createMember}
            onDeleteLabel={handleDeleteLabel}
            onDeleteMember={handleDeleteMember}
            matchCount={visibleTasks.length}
            totalCount={boardTasks.length}
          />
          <Board
            columns={columns}
            tasks={visibleTasks}
            onQuickAdd={quickAdd}
            onMoveTask={handleMoveTask}
            onDeleteTask={handleTrashTask}
            onOpenTask={openTask}
            onAddColumn={board.createColumn}
            onMoveColumn={(columnId, position) => void handleUpdateColumn(columnId, { position })}
            onUpdateColumn={handleUpdateColumn}
            onDeleteColumn={handleDeleteColumn}
            filtered={filtered}
          />
        </>
      )}

      <NewTaskDialog
        open={dialogOpen}
        columns={columns}
        onClose={closeDialog}
        onCreate={createTask}
      />
      {selectedTask && (
        <TaskDetailPanel
          key={selectedTask.id}
          task={selectedTask}
          userId={session.userId}
          columns={columns}
          allLabels={labels}
          allMembers={members}
          onClose={closeTask}
          onSave={handleSaveTask}
          onDelete={deleteTask}
          onSetLabels={setTaskLabels}
          onCreateLabel={createLabel}
          onDeleteLabel={handleDeleteLabel}
          onSetAssignees={setTaskAssignees}
          onCreateMember={createMember}
          onDeleteMember={handleDeleteMember}
          onCommentCountChange={adjustCommentCount}
        />
      )}
      {celebration && (
        <Celebration key={celebration.key} taskId={celebration.taskId} onDone={endCelebration} />
      )}
      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  )
}
