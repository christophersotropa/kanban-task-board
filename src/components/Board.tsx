import { COLUMNS, type Task } from '../lib/types'
import { Column } from './Column'

export function Board({ tasks }: { tasks: Task[] }) {
  return (
    <main className="flex flex-1 gap-3 overflow-x-auto p-4 sm:p-5">
      {COLUMNS.map((column) => (
        <Column
          key={column.status}
          column={column}
          tasks={tasks.filter((t) => t.status === column.status)}
        />
      ))}
    </main>
  )
}
