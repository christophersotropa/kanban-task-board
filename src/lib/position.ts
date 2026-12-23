export const POSITION_GAP = 1000

/** A sort key that lands strictly between two neighbours (either may be absent). */
export function between(prev: number | undefined, next: number | undefined): number {
  if (prev === undefined && next === undefined) return POSITION_GAP
  if (prev === undefined) return (next as number) - POSITION_GAP
  if (next === undefined) return prev + POSITION_GAP
  return (prev + next) / 2
}

/** Sort key that places a new item after everything in `items`. */
export function positionAtEnd(items: { position: number }[]): number {
  let max: number | undefined
  for (const item of items) {
    if (max === undefined || item.position > max) max = item.position
  }
  return between(max, undefined)
}

export function byPosition(
  a: { position: number; created_at?: string },
  b: { position: number; created_at?: string },
): number {
  return a.position - b.position || (a.created_at ?? '').localeCompare(b.created_at ?? '')
}
