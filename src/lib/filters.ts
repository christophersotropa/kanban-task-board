import type { Task, TaskPriority } from './types'

export interface Filters {
  query: string
  priorities: Set<TaskPriority>
  labelIds: Set<string>
}

export const EMPTY_FILTERS: Filters = { query: '', priorities: new Set(), labelIds: new Set() }

export function hasActiveFilters(f: Filters): boolean {
  return f.query.trim() !== '' || f.priorities.size > 0 || f.labelIds.size > 0
}

export function matchesFilters(task: Task, filters: Filters): boolean {
  const q = filters.query.trim().toLowerCase()
  if (q && !task.title.toLowerCase().includes(q) && !task.description?.toLowerCase().includes(q)) {
    return false
  }
  if (filters.priorities.size > 0 && !filters.priorities.has(task.priority)) return false
  if (filters.labelIds.size > 0 && !task.labels.some((l) => filters.labelIds.has(l.id))) return false
  return true
}

/** Returns a copy of the set with `value` added or removed. */
export function toggleIn<T>(set: Set<T>, value: T): Set<T> {
  const next = new Set(set)
  if (next.has(value)) next.delete(value)
  else next.add(value)
  return next
}
