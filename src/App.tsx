import { useCallback, useState } from 'react'
import { Board } from './components/Board'
import { BoardSkeleton, ErrorState, SetupState } from './components/BoardStates'
import { Header } from './components/Header'
import { NewTaskDialog } from './components/NewTaskDialog'
import { TaskDetailPanel } from './components/TaskDetailPanel'
import { Toast, type ToastMessage } from './components/Toast'
import { useGuestSession } from './hooks/useGuestSession'
import { useTasks } from './hooks/useTasks'
import { isSupabaseConfigured } from './lib/supabase'
import type { Task, TaskStatus } from './lib/types'

export default function App() {
  if (!isSupabaseConfigured) {
    return (
      <div className="flex h-full flex-col">
        <Header totalTasks={0} doneTasks={0} />
        <SetupState />
      </div>
    )
  }
  return <ConnectedApp />
}

function ConnectedApp() {
  const session = useGuestSession()
  const { tasks, loading, error, reload, createTask, updateTask, moveTask, deleteTask } =
    useTasks(session.userId)
  const [dialog, setDialog] = useState<{ open: boolean; status: TaskStatus }>({
    open: false,
    status: 'todo',
  })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [toast, setToast] = useState<ToastMessage | null>(null)

  const openDialog = (status: TaskStatus = 'todo') => setDialog({ open: true, status })
  const closeDialog = () => setDialog((d) => ({ ...d, open: false }))
  const openTask = useCallback((task: Task) => setSelectedId(task.id), [])
  const closeTask = useCallback(() => setSelectedId(null), [])
  const dismissToast = useCallback(() => setToast(null), [])

  async function handleMoveTask(taskId: string, status: TaskStatus) {
    const result = await moveTask(taskId, status)
    if (result.error) {
      setToast({ id: Date.now(), text: `Couldn't move the task — ${result.error}` })
    }
  }

  const ready = session.status === 'ready' && !loading && !error
  const doneTasks = tasks.filter((t) => t.status === 'done').length
  // Derived from the list so the panel always reflects the latest saved state.
  const selectedTask = tasks.find((t) => t.id === selectedId) ?? null

  return (
    <div className="flex h-full flex-col">
      <Header
        totalTasks={tasks.length}
        doneTasks={doneTasks}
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
        <Board
          tasks={tasks}
          onAddTask={openDialog}
          onMoveTask={handleMoveTask}
          onOpenTask={openTask}
        />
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
          onClose={closeTask}
          onSave={updateTask}
          onDelete={deleteTask}
        />
      )}
      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  )
}
