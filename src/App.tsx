import { Board } from './components/Board'
import { Header } from './components/Header'
import { MOCK_TASKS } from './lib/mockTasks'

export default function App() {
  const tasks = MOCK_TASKS
  return (
    <div className="flex h-full flex-col">
      <Header totalTasks={tasks.length} doneTasks={tasks.filter((t) => t.status === 'done').length} />
      <Board tasks={tasks} />
    </div>
  )
}
