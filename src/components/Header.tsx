import type { Theme } from '../hooks/useTheme'

export interface BoardStats {
  total: number
  done: number
  overdue: number
}

interface HeaderProps {
  stats: BoardStats
  theme: Theme
  onToggleTheme: () => void
  onNewTask?: () => void
}

function Stat({ value, label, tone }: { value: number; label: string; tone?: 'danger' | 'success' }) {
  const color =
    tone === 'danger' && value > 0
      ? 'text-rose-600 dark:text-rose-400'
      : tone === 'success' && value > 0
        ? 'text-emerald-600 dark:text-emerald-400'
        : 'text-ink-900'
  return (
    <div className="flex items-baseline gap-1">
      <span className={`text-sm font-semibold tabular-nums ${color}`}>{value}</span>
      <span className="text-[11px] text-ink-500">{label}</span>
    </div>
  )
}

export function Header({ stats, theme, onToggleTheme, onNewTask }: HeaderProps) {
  const pct = stats.total === 0 ? 0 : Math.round((stats.done / stats.total) * 100)
  return (
    <header className="flex items-center gap-3 border-b border-edge bg-canvas px-4 py-3 sm:px-5">
      <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand-600">
        <svg viewBox="0 0 32 32" className="size-4">
          <rect x="6" y="7" width="5.5" height="18" rx="1.75" fill="#fff" opacity="0.95" />
          <rect x="13.25" y="7" width="5.5" height="12" rx="1.75" fill="#fff" opacity="0.7" />
          <rect x="20.5" y="7" width="5.5" height="7" rx="1.75" fill="#fff" opacity="0.45" />
        </svg>
      </div>
      <div className="min-w-0">
        <h1 className="text-sm font-semibold tracking-tight text-ink-900">Flow</h1>
        <p className="truncate text-[11px] text-ink-500">Your personal task board</p>
      </div>

      <div className="ml-2 hidden items-center gap-4 border-l border-edge pl-4 sm:flex">
        <Stat value={stats.total} label="tasks" />
        <Stat value={stats.done} label="done" tone="success" />
        <Stat value={stats.overdue} label="overdue" tone="danger" />
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-edge">
            <div
              className="h-full rounded-full bg-emerald-500 transition-[width] duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-[11px] tabular-nums text-ink-500">{pct}%</span>
        </div>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          className="rounded-lg p-1.5 text-ink-500 transition-colors hover:bg-edge hover:text-ink-900"
        >
          {theme === 'dark' ? (
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75">
              <circle cx="12" cy="12" r="4" />
              <path
                d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" strokeLinejoin="round" />
            </svg>
          )}
        </button>
        <button
          type="button"
          onClick={onNewTask}
          disabled={!onNewTask}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 disabled:opacity-50"
        >
          <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.75">
            <path d="M8 3.5v9M3.5 8h9" strokeLinecap="round" />
          </svg>
          New task
        </button>
      </div>
    </header>
  )
}
