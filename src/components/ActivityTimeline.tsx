import { useState, type FormEvent, type KeyboardEvent } from 'react'
import type { TimelineItem } from '../hooks/useTaskTimeline'
import { formatDueDate, timeAgo } from '../lib/format'
import type { ActivityEvent } from '../lib/types'
import { Spinner } from './NewTaskDialog'

// New events store column titles; rows logged before custom columns store these keys.
const STATUS_TITLE: Record<string, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
  done: 'Done',
}
const PRIORITY_TITLE: Record<string, string> = { low: 'Low', normal: 'Normal', high: 'High' }

function Swatch({ color }: { color?: string | null }) {
  if (!color) return null
  return <span className="inline-block size-2 rounded-full align-middle" style={{ backgroundColor: color }} />
}

/** Human sentence for a trigger-written activity row. */
function describe(event: ActivityEvent) {
  const { data } = event
  switch (event.kind) {
    case 'created':
      return <>Created this task</>
    case 'status_changed':
      return (
        <>
          Moved from <b>{STATUS_TITLE[data.from ?? ''] ?? data.from ?? 'a deleted column'}</b> →{' '}
          <b>{STATUS_TITLE[data.to ?? ''] ?? data.to ?? 'a deleted column'}</b>
        </>
      )
    case 'title_changed':
      return (
        <>
          Renamed to <b>“{data.to}”</b>
        </>
      )
    case 'priority_changed':
      return (
        <>
          Priority set to <b>{PRIORITY_TITLE[data.to ?? ''] ?? data.to}</b>
        </>
      )
    case 'due_date_changed':
      return data.to ? (
        <>
          Due date set to <b>{formatDueDate(data.to)}</b>
        </>
      ) : (
        <>Due date removed</>
      )
    case 'description_changed':
      return <>Updated the description</>
    case 'label_added':
      return (
        <>
          Added label <Swatch color={data.color} /> <b>{data.name}</b>
        </>
      )
    case 'label_removed':
      return (
        <>
          Removed label <Swatch color={data.color} /> <b>{data.name}</b>
        </>
      )
    case 'assignee_added':
      return (
        <>
          Assigned to <Swatch color={data.color} /> <b>{data.name}</b>
        </>
      )
    case 'assignee_removed':
      return (
        <>
          Unassigned <Swatch color={data.color} /> <b>{data.name}</b>
        </>
      )
    default:
      return <>{event.kind}</>
  }
}

interface ActivityTimelineProps {
  items: TimelineItem[] | null
  loading: boolean
  error: string | null
  onAddComment: (body: string) => Promise<{ error: string | null }>
  onDeleteComment: (commentId: string) => Promise<{ error: string | null }>
}

export function ActivityTimeline({
  items,
  loading,
  error,
  onAddComment,
  onDeleteComment,
}: ActivityTimelineProps) {
  const [body, setBody] = useState('')
  const [posting, setPosting] = useState(false)
  const [postError, setPostError] = useState<string | null>(null)

  async function submit(event?: FormEvent) {
    event?.preventDefault()
    if (!body.trim() || posting) return
    setPosting(true)
    setPostError(null)
    const result = await onAddComment(body)
    setPosting(false)
    if (result.error) {
      setPostError(result.error)
      return
    }
    setBody('')
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void submit()
  }

  return (
    <section className="border-t border-edge px-5 py-4" aria-labelledby="activity-heading">
      <h3 id="activity-heading" className="mb-3 text-xs font-semibold text-ink-700">
        Activity
      </h3>

      <form onSubmit={submit} className="mb-4">
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={onKeyDown}
          rows={2}
          maxLength={2000}
          placeholder="Write a comment…"
          className="w-full resize-none rounded-lg border border-edge bg-canvas px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400 outline-none transition-shadow focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        />
        <div className="mt-1.5 flex items-center gap-2">
          <button
            type="submit"
            disabled={posting || !body.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 disabled:opacity-50"
          >
            {posting && <Spinner className="size-3" />}
            Comment
          </button>
          <span className="text-[11px] text-ink-400">Ctrl/⌘ + Enter</span>
          {postError && <span className="text-[11px] text-rose-600 dark:text-rose-400">{postError}</span>}
        </div>
      </form>

      {loading ? (
        <div className="space-y-3" aria-busy>
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex animate-pulse gap-3">
              <div className="mt-1 size-2 rounded-full bg-edge" />
              <div className="h-3 flex-1 rounded bg-edge" style={{ maxWidth: `${70 - i * 15}%` }} />
            </div>
          ))}
        </div>
      ) : error ? (
        <p className="text-xs text-rose-600 dark:text-rose-400">Couldn't load activity — {error}</p>
      ) : items && items.length === 0 ? (
        <p className="text-xs text-ink-400">No activity yet.</p>
      ) : (
        <ol className="relative ml-1 space-y-3 border-l border-edge pl-4">
          {[...(items ?? [])].reverse().map((item) =>
            item.type === 'comment' ? (
              <li key={item.comment.id} className="group/comment relative">
                <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full bg-brand-500 ring-2 ring-surface" />
                <div className="rounded-lg border border-edge bg-canvas px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-ink-700">You</span>
                    <time dateTime={item.at} className="text-[11px] text-ink-400">
                      {timeAgo(item.at)}
                    </time>
                    <button
                      type="button"
                      onClick={() => void onDeleteComment(item.comment.id)}
                      aria-label="Delete comment"
                      className="ml-auto rounded p-0.5 text-ink-400 opacity-0 transition-opacity group-hover/comment:opacity-100 hover:text-rose-600 focus-visible:opacity-100"
                    >
                      <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M4 4l8 8M12 4l-8 8" strokeLinecap="round" />
                      </svg>
                    </button>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed whitespace-pre-wrap text-ink-900">
                    {item.comment.body}
                  </p>
                </div>
              </li>
            ) : (
              <li key={item.event.id} className="relative text-xs text-ink-500">
                <span className="absolute top-1.5 -left-[19px] size-1.5 rounded-full bg-ink-400 ring-2 ring-surface" />
                <span className="[&_b]:font-medium [&_b]:text-ink-700">{describe(item.event)}</span>
                <span className="text-ink-400"> · {timeAgo(item.at)}</span>
              </li>
            ),
          )}
        </ol>
      )}
    </section>
  )
}
