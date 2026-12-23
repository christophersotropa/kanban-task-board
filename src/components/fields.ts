import type { TaskPriority } from '../lib/types'

export const fieldClass =
  'w-full rounded-lg border border-edge bg-canvas px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400 outline-none transition-shadow focus:border-brand-500 focus:ring-2 focus:ring-brand-100'

export const labelClass = 'mb-1 block text-xs font-medium text-ink-700'

export const PRIORITIES: { value: TaskPriority; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'High' },
]
