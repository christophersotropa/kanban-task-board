import { useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { SWATCH_COLORS } from '../lib/types'

const PIECES = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2
  const distance = i % 2 === 0 ? 34 : 22
  return {
    left: `${50 + Math.cos(angle) * 50}%`,
    top: `${50 + Math.sin(angle) * 50}%`,
    dx: `${Math.round(Math.cos(angle) * distance)}px`,
    dy: `${Math.round(Math.sin(angle) * distance)}px`,
    rot: `${i % 2 === 0 ? 140 : -140}deg`,
    color: SWATCH_COLORS[i % SWATCH_COLORS.length],
    round: i % 3 === 0,
  }
})

interface CelebrationProps {
  taskId: string
  /** Called when the burst has finished (must be stable). */
  onDone: () => void
}

/**
 * A short confetti burst around a card that was just completed. Rendered in a
 * portal and pinned to the card's on-screen box so the column's scroll
 * container can't clip it.
 */
export function Celebration({ taskId, onDone }: CelebrationProps) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const card = document.querySelector(`[data-task-id="${taskId}"]`)
    const node = ref.current
    if (!card || !node) {
      onDone()
      return
    }
    const rect = card.getBoundingClientRect()
    node.style.left = `${rect.left}px`
    node.style.top = `${rect.top}px`
    node.style.width = `${rect.width}px`
    node.style.height = `${rect.height}px`
    node.style.visibility = 'visible'
    const timer = window.setTimeout(onDone, 900)
    return () => window.clearTimeout(timer)
  }, [taskId, onDone])

  return createPortal(
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed z-50 motion-reduce:hidden"
      style={{ visibility: 'hidden' }}
    >
      <div className="absolute inset-0 rounded-lg animate-[celebrate-ring_600ms_ease-out_both]" />
      {PIECES.map((piece, i) => (
        <span
          key={i}
          className={`absolute size-1.5 animate-[confetti-burst_750ms_cubic-bezier(0.2,0.7,0.3,1)_both] ${
            piece.round ? 'rounded-full' : 'rounded-[1px]'
          }`}
          style={
            {
              left: piece.left,
              top: piece.top,
              backgroundColor: piece.color,
              '--dx': piece.dx,
              '--dy': piece.dy,
              '--rot': piece.rot,
            } as React.CSSProperties
          }
        />
      ))}
    </div>,
    document.body,
  )
}
