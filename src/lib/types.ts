export type TaskPriority = 'low' | 'normal' | 'high'

export interface Label {
  id: string
  name: string
  color: string // #rrggbb
}

/** A team member the user can assign tasks to (not an auth user). */
export interface Member {
  id: string
  name: string
  color: string // #rrggbb, used for the avatar
}

export interface Task {
  id: string
  title: string
  description: string | null
  /** The board column this task sits in. */
  column_id: string
  priority: TaskPriority
  due_date: string | null // ISO date (yyyy-mm-dd)
  /** Sort key within a column; sparse so a reorder updates one row. */
  position: number
  user_id: string
  created_at: string
  labels: Label[]
  assignees: Member[]
  /** PostgREST aggregate: `comments(count)` comes back as a one-element array. */
  comments: { count: number }[]
}

export interface Comment {
  id: string
  task_id: string
  body: string
  created_at: string
}

export type ActivityKind =
  | 'created'
  | 'status_changed'
  | 'title_changed'
  | 'priority_changed'
  | 'due_date_changed'
  | 'description_changed'
  | 'label_added'
  | 'label_removed'
  | 'assignee_added'
  | 'assignee_removed'

export interface ActivityEvent {
  id: string
  task_id: string
  kind: ActivityKind
  data: { from?: string | null; to?: string | null; name?: string; color?: string | null }
  created_at: string
}

export function commentCount(task: Task): number {
  return task.comments?.[0]?.count ?? 0
}

/** A user-defined board column. */
export interface BoardColumn {
  id: string
  title: string
  /** #rrggbb accent dot. */
  color: string
  /** Sort key across the board; sparse like task positions. */
  position: number
  /** Tasks in this column count as completed. */
  is_done: boolean
}

/** Seeded for a brand-new guest so the board is never empty. */
export const DEFAULT_COLUMNS: Omit<BoardColumn, 'id'>[] = [
  { title: 'To Do', color: '#94a3b8', position: 1000, is_done: false },
  { title: 'In Progress', color: '#3b82f6', position: 2000, is_done: false },
  { title: 'In Review', color: '#f59e0b', position: 3000, is_done: false },
  { title: 'Done', color: '#10b981', position: 4000, is_done: true },
]

/** Preset swatches offered when creating a label or a team member. */
export const SWATCH_COLORS = [
  '#ef4444', // red
  '#f97316', // orange
  '#eab308', // yellow
  '#22c55e', // green
  '#14b8a6', // teal
  '#3b82f6', // blue
  '#8b5cf6', // violet
  '#ec4899', // pink
] as const
