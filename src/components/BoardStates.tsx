import { DEFAULT_COLUMNS } from '../lib/types'
import { Spinner } from './NewTaskDialog'

/** Skeleton board shown while the guest session or tasks are loading. */
export function BoardSkeleton() {
  return (
    <main
      className="flex min-h-0 flex-1 items-start gap-3 overflow-x-auto p-4 sm:p-5"
      aria-busy
      aria-label="Loading board"
    >
      {DEFAULT_COLUMNS.map((column, i) => (
        <section
          key={column.title}
          className="flex w-[82vw] shrink-0 flex-col rounded-xl bg-column ring-1 ring-ink-900/[0.04] sm:w-72"
        >
          <header className="flex items-center gap-2 px-3 pt-3 pb-2">
            <span className="size-2 rounded-full" style={{ backgroundColor: column.color }} />
            <h2 className="text-[13px] font-semibold text-ink-700">{column.title}</h2>
          </header>
          <div className="flex flex-col gap-2 px-2 pb-2">
            {Array.from({ length: 3 - (i % 2) }).map((_, j) => (
              <div key={j} className="animate-pulse rounded-lg border border-edge bg-canvas p-3">
                <div className="h-3 w-3/4 rounded bg-edge" />
                <div className="mt-2 h-2.5 w-1/2 rounded bg-edge/60" />
                <div className="mt-3 flex gap-1.5">
                  <div className="h-4 w-12 rounded-md bg-edge/60" />
                  <div className="h-4 w-16 rounded-md bg-edge/60" />
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </main>
  )
}

interface ErrorStateProps {
  title: string
  message: string
  onRetry?: () => void
  retrying?: boolean
}

export function ErrorState({ title, message, onRetry, retrying }: ErrorStateProps) {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-2xl border border-edge bg-canvas p-6 text-center shadow-card">
        <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.75">
            <path d="M12 8v5M12 16.5v.5" strokeLinecap="round" />
            <path d="M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z" />
          </svg>
        </div>
        <h2 className="mt-3 text-sm font-semibold text-ink-900">{title}</h2>
        <p className="mt-1 text-xs leading-relaxed text-ink-500">{message}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            disabled={retrying}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-ink-900 px-3.5 py-1.5 text-xs font-semibold text-canvas transition-colors hover:bg-ink-700 disabled:opacity-60"
          >
            {retrying && <Spinner />}
            Try again
          </button>
        )}
      </div>
    </main>
  )
}

/** Shown when the Supabase env vars are missing (local dev without a .env). */
export function SetupState() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-edge bg-canvas p-6 shadow-card">
        <h2 className="text-sm font-semibold text-ink-900">Connect Supabase to get started</h2>
        <p className="mt-1 text-xs leading-relaxed text-ink-500">
          Copy <code className="rounded bg-edge px-1 py-0.5">.env.example</code> to{' '}
          <code className="rounded bg-edge px-1 py-0.5">.env</code>, add your project URL and anon
          key, then restart the dev server.
        </p>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-zinc-900 p-3 text-[11px] leading-relaxed text-zinc-200">
{`VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...`}
        </pre>
      </div>
    </main>
  )
}
