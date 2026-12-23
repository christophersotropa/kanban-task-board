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

/** "just now", "5m ago", "3h ago", "2d ago", then a short date. */
export function timeAgo(iso: string, now = new Date()): string {
  const seconds = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 1000))
  if (seconds < 45) return 'just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function formatDueDate(dueDate: string): string {
  const due = new Date(dueDate + 'T00:00:00')
  return due.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
