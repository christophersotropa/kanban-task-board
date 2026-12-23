export type DueUrgency = 'overdue' | 'soon' | 'later'

/** Classify a due date: overdue, due within 2 days, or later. */
export function dueUrgency(dueDate: string, today = new Date()): DueUrgency {
  const due = new Date(dueDate + 'T23:59:59')
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  if (due < startOfToday) return 'overdue'
  const msLeft = due.getTime() - startOfToday.getTime()
  if (msLeft <= 3 * 24 * 60 * 60 * 1000) return 'soon'
  return 'later'
}

export function formatDueDate(dueDate: string): string {
  const due = new Date(dueDate + 'T00:00:00')
  return due.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
