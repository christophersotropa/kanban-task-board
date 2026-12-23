interface HeaderProps {
  totalTasks: number
  doneTasks: number
  onNewTask?: () => void
}

export function Header({ totalTasks, doneTasks, onNewTask }: HeaderProps) {
  return (
    <header className="flex items-center gap-3 border-b border-edge bg-canvas px-5 py-3">
      <div className="flex size-7 items-center justify-center rounded-lg bg-brand-600">
        <svg viewBox="0 0 32 32" className="size-4">
          <rect x="6" y="7" width="5.5" height="18" rx="1.75" fill="#fff" opacity="0.95" />
          <rect x="13.25" y="7" width="5.5" height="12" rx="1.75" fill="#fff" opacity="0.7" />
          <rect x="20.5" y="7" width="5.5" height="7" rx="1.75" fill="#fff" opacity="0.45" />
        </svg>
      </div>
      <div>
        <h1 className="text-sm font-semibold tracking-tight text-ink-900">Flow</h1>
        <p className="text-[11px] text-ink-500">
          {doneTasks} of {totalTasks} tasks done
        </p>
      </div>
      <button
        type="button"
        onClick={onNewTask}
        disabled={!onNewTask}
        className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 disabled:opacity-50"
      >
        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M8 3.5v9M3.5 8h9" strokeLinecap="round" />
        </svg>
        New task
      </button>
    </header>
  )
}
