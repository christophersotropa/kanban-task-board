import { useCallback, useMemo, useState } from 'react'
import { Board } from './components/Board'
import { BoardSkeleton, ErrorState, SetupState } from './components/BoardStates'
import { Header, type BoardStats } from './components/Header'
import { NewTaskDialog } from './components/NewTaskDialog'
import { TaskDetailPanel } from './components/TaskDetailPanel'
import { Toast, type ToastMessage } from './components/Toast'
import { Toolbar } from './components/Toolbar'
import { useGuestSession } from './hooks/useGuestSession'
import { useLabels } from './hooks/useLabels'
import { useMembers } from './hooks/useMembers'
import { useTasks } from './hooks/useTasks'
import { useTheme, type Theme } from './hooks/useTheme'
import { EMPTY_FILTERS, hasActiveFilters, matchesFilters, without, type Filters } from './lib/filters'
import { dueUrgency } from './lib/format'
import { isSupabaseConfigured } from './lib/supabase'
import type { Label, Member, Task, TaskStatus } from './lib/types'

const NO_STATS: BoardStats = { total: 0, done: 0, overdue: 0 }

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
    adjustCommentCount,
    deleteTask,
  } = useTasks(session.userId)
  const { labels, createLabel, deleteLabel } = useLabels(session.userId)
  const { members, createMember, deleteMember } = useMembers(session.userId)

  const [dialog, setDialog] = useState<{ open: boolean; status: TaskStatus }>({
    open: false,
    status: 'todo',
  })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const [toast, setToast] = useState<ToastMessage | null>(null)

  const openDialog = (status: TaskStatus = 'todo') => setDialog({ open: true, status })
  const closeDialog = () => setDialog((d) => ({ ...d, open: false }))
  const openTask = useCallback((task: Task) => setSelectedId(task.id), [])
  const closeTask = useCallback(() => setSelectedId(null), [])
  const dismissToast = useCallback(() => setToast(null), [])
  const showError = (text: string) => setToast({ id: Date.now(), text })

  const quickAdd = useCallback(
    (status: TaskStatus, title: string) => createTask({ title, priority: 'normal', status }),
    [createTask],
  )

  async function handleMoveTask(taskId: string, status: TaskStatus, position: number) {
    const result = await moveTask(taskId, status, position)
    if (result.error) showError(`Couldn't move the task — ${result.error}`)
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

  const stats = useMemo<BoardStats>(
    () => ({
      total: tasks.length,
      done: tasks.filter((t) => t.status === 'done').length,
      overdue: tasks.filter(
        (t) => t.status !== 'done' && t.due_date && dueUrgency(t.due_date) === 'overdue',
      ).length,
    }),
    [tasks],
  )

  const filtered = hasActiveFilters(filters)
  const visibleTasks = useMemo(
    () => (filtered ? tasks.filter((t) => matchesFilters(t, filters)) : tasks),
    [tasks, filters, filtered],
  )

  const ready = session.status === 'ready' && !loading && !error
  // Derived from the list so the panel always reflects the latest saved state.
  const selectedTask = tasks.find((t) => t.id === selectedId) ?? null

  return (
    <div className="flex h-full flex-col">
      <Header
        stats={stats}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onNewTask={ready ? () => openDialog() : undefined}
      />

      {session.status === 'error' ? (
        <ErrorState
          title="Couldn't start a guest session"
          message={session.error}
          onRetry={() => window.location.reload()}
        />
      ) : session.status === 'loading' || (loading && tasks.length === 0) ? (
        <BoardSkeleton />
      ) : error ? (
        <ErrorState
          title="Couldn't load your board"
          message={error}
          onRetry={() => void reload()}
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
            matchCount={visibleTasks.length}
            totalCount={tasks.length}
          />
          <Board
            tasks={visibleTasks}
            onQuickAdd={quickAdd}
            onMoveTask={handleMoveTask}
            onOpenTask={openTask}
            filtered={filtered}
          />
        </>
      )}

      <NewTaskDialog
        open={dialog.open}
        initialStatus={dialog.status}
        onClose={closeDialog}
        onCreate={createTask}
      />
      {selectedTask && (
        <TaskDetailPanel
          key={selectedTask.id}
          task={selectedTask}
          userId={session.userId}
          allLabels={labels}
          allMembers={members}
          onClose={closeTask}
          onSave={updateTask}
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
      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  )
}
