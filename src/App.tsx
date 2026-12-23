import { useCallback, useState } from 'react'
import { Board } from './components/Board'
import { BoardSkeleton, ErrorState, SetupState } from './components/BoardStates'
import { Header } from './components/Header'
import { NewTaskDialog } from './components/NewTaskDialog'
import { Toast, type ToastMessage } from './components/Toast'
import { useGuestSession } from './hooks/useGuestSession'
import { useTasks } from './hooks/useTasks'
import { isSupabaseConfigured } from './lib/supabase'
import type { TaskStatus } from './lib/types'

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
  const { tasks, loading, error, reload, createTask, moveTask } = useTasks(session.userId)
  const [dialog, setDialog] = useState<{ open: boolean; status: TaskStatus }>({
    open: false,
    status: 'todo',
  })
  const [toast, setToast] = useState<ToastMessage | null>(null)

  const openDialog = (status: TaskStatus = 'todo') => setDialog({ open: true, status })
  const closeDialog = () => setDialog((d) => ({ ...d, open: false }))
  const dismissToast = useCallback(() => setToast(null), [])

  async function handleMoveTask(taskId: string, status: TaskStatus) {
    const result = await moveTask(taskId, status)
    if (result.error) {
      setToast({ id: Date.now(), text: `Couldn't move the task — ${result.error}` })
    }
  }

  const ready = session.status === 'ready' && !loading && !error
  const doneTasks = tasks.filter((t) => t.status === 'done').length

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
        <Board tasks={tasks} onAddTask={openDialog} onMoveTask={handleMoveTask} />
      )}

      <NewTaskDialog
        open={dialog.open}
        initialStatus={dialog.status}
        onClose={closeDialog}
        onCreate={createTask}
      />
      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  )
}
