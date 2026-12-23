import { COLUMNS, type Task, type TaskStatus } from '../lib/types'
import { Column } from './Column'

interface BoardProps {
  tasks: Task[]
  onAddTask: (status: TaskStatus) => void
}

export function Board({ tasks, onAddTask }: BoardProps) {
  return (
    <main className="flex flex-1 gap-3 overflow-x-auto p-4 sm:p-5">
      {COLUMNS.map((column) => (
        <Column
          key={column.status}
          column={column}
          tasks={tasks.filter((t) => t.status === column.status)}
          onAddTask={onAddTask}
        />
      ))}
    </main>
  )
}
