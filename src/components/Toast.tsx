import { useEffect } from 'react'

export interface ToastMessage {
  id: number
  text: string
}

interface ToastProps {
  toast: ToastMessage | null
  onDismiss: () => void
}

/** Single transient error toast, bottom-center, auto-dismisses. */
export function Toast({ toast, onDismiss }: ToastProps) {
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(onDismiss, 4500)
    return () => window.clearTimeout(timer)
  }, [toast, onDismiss])

  if (!toast) return null
  return (
    <div
      role="alert"
      className="pointer-events-none fixed inset-x-0 bottom-5 flex justify-center px-4"
    >
      <div className="pointer-events-auto flex max-w-md items-start gap-2.5 rounded-xl bg-zinc-900 px-3.5 py-2.5 text-xs text-white shadow-xl ring-1 ring-white/10">
        <svg viewBox="0 0 24 24" className="mt-px size-4 shrink-0 text-rose-400" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M12 8v5M12 16.5v.5" strokeLinecap="round" />
          <circle cx="12" cy="12" r="9" />
        </svg>
        <p className="leading-relaxed">{toast.text}</p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="-mr-1 ml-1 rounded-md p-0.5 text-zinc-400 transition-colors hover:text-white"
        >
          <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M4 4l8 8M12 4l-8 8" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </div>
  )
}
