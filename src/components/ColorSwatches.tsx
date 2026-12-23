import { SWATCH_COLORS } from '../lib/types'

interface ColorSwatchesProps {
  value: string
  onChange: (color: string) => void
  label: string
}

export function ColorSwatches({ value, onChange, label }: ColorSwatchesProps) {
  return (
    <div className="flex items-center gap-1.5" role="radiogroup" aria-label={label}>
      {SWATCH_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={c}
          onClick={() => onChange(c)}
          style={{ backgroundColor: c }}
          className={`size-5 rounded-full transition-transform ${
            value === c ? 'scale-110 ring-2 ring-ink-900/70 ring-offset-1 ring-offset-canvas' : 'hover:scale-110'
          }`}
        />
      ))}
    </div>
  )
}
