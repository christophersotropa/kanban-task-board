import type { Label } from '../lib/types'

interface LabelChipProps {
  label: Label
  size?: 'sm' | 'md'
  selected?: boolean
  onClick?: () => void
  onRemove?: () => void
}

/** Colored label pill; tinted from the label's hex color via color-mix. */
export function LabelChip({ label, size = 'sm', selected, onClick, onRemove }: LabelChipProps) {
  const style = {
    '--label': label.color,
    // Mixed against the theme tokens so chips stay legible in light and dark.
    backgroundColor: selected
      ? 'color-mix(in srgb, var(--label) 22%, var(--color-canvas))'
      : 'color-mix(in srgb, var(--label) 12%, var(--color-canvas))',
    color: 'color-mix(in srgb, var(--label) 70%, var(--color-ink-900))',
    boxShadow: selected
      ? 'inset 0 0 0 1.5px color-mix(in srgb, var(--label) 70%, var(--color-canvas))'
      : 'inset 0 0 0 1px color-mix(in srgb, var(--label) 35%, var(--color-canvas))',
  } as React.CSSProperties

  const padding = size === 'sm' ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-1 text-xs'
  const Tag = onClick ? 'button' : 'span'

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-pressed={onClick ? selected : undefined}
      style={style}
      className={`inline-flex max-w-full items-center gap-1 rounded-md font-medium transition-[background-color,box-shadow] ${padding} ${
        onClick ? 'cursor-pointer hover:brightness-95' : ''
      }`}
    >
      <span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: label.color }} />
      <span className="truncate">{label.name}</span>
      {onRemove && (
        <span
          role="button"
          tabIndex={0}
          aria-label={`Delete label ${label.name}`}
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              e.stopPropagation()
              onRemove()
            }
          }}
          title={`Delete label ${label.name}`}
          className="-mr-0.5 cursor-pointer rounded-sm opacity-70 transition-opacity hover:opacity-100"
        >
          <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.75">
            <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" strokeLinecap="round" />
          </svg>
        </span>
      )}
    </Tag>
  )
}
