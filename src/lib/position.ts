import type { Task, TaskStatus } from './types'

export const POSITION_GAP = 1000

/** A sort key that lands strictly between two neighbours (either may be absent). */
export function between(prev: number | undefined, next: number | undefined): number {
  if (prev === undefined && next === undefined) return POSITION_GAP
  if (prev === undefined) return (next as number) - POSITION_GAP
  if (next === undefined) return prev + POSITION_GAP
  return (prev + next) / 2
}

/** Sort key that places a new task at the bottom of `status`. */
export function positionAtEnd(tasks: Task[], status: TaskStatus): number {
  let max: number | undefined
  for (const t of tasks) {
    if (t.status === status && (max === undefined || t.position > max)) max = t.position
  }
  return between(max, undefined)
}

export function byPosition(a: Task, b: Task): number {
  return a.position - b.position || a.created_at.localeCompare(b.created_at)
}
