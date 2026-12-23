import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { ActivityEvent, Comment } from '../lib/types'

export type TimelineItem =
  | { type: 'comment'; at: string; comment: Comment }
  | { type: 'activity'; at: string; event: ActivityEvent }

type Result = { error: string | null }

async function fetchTimeline(taskId: string) {
  const [comments, activity] = await Promise.all([
    supabase.from('comments').select('id, task_id, body, created_at').eq('task_id', taskId),
    supabase.from('task_activity').select('id, task_id, kind, data, created_at').eq('task_id', taskId),
  ])
  const error = comments.error ?? activity.error
  if (error) return { items: null, error: error.message }
  const items: TimelineItem[] = [
    ...((comments.data ?? []) as Comment[]).map((c) => ({
      type: 'comment' as const,
      at: c.created_at,
      comment: c,
    })),
    ...((activity.data ?? []) as ActivityEvent[]).map((e) => ({
      type: 'activity' as const,
      at: e.created_at,
      event: e,
    })),
  ].sort((a, b) => a.at.localeCompare(b.at))
  return { items, error: null }
}

/**
 * Comments and trigger-written activity for one task, merged into a single
 * chronological list. Call `refresh()` after a mutation that the triggers log.
 */
export function useTaskTimeline(taskId: string, userId: string | null) {
  const [items, setItems] = useState<TimelineItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const result = await fetchTimeline(taskId)
    if (result.items) {
      setItems(result.items)
      setError(null)
    } else {
      setError(result.error)
    }
  }, [taskId])

  useEffect(() => {
    let stale = false
    fetchTimeline(taskId).then((result) => {
      if (stale) return
      if (result.items) setItems(result.items)
      else setError(result.error)
    })
    return () => {
      stale = true
    }
  }, [taskId])

  const addComment = useCallback(
    async (body: string): Promise<Result> => {
      if (!userId) return { error: 'No session yet.' }
      const { data, error } = await supabase
        .from('comments')
        .insert({ task_id: taskId, body: body.trim(), user_id: userId })
        .select('id, task_id, body, created_at')
        .single()
      if (error) return { error: error.message }
      const comment = data as Comment
      setItems((prev) => [...(prev ?? []), { type: 'comment', at: comment.created_at, comment }])
      return { error: null }
    },
    [taskId, userId],
  )

  const deleteComment = useCallback(async (commentId: string): Promise<Result> => {
    let removed: TimelineItem | undefined
    setItems((prev) => {
      if (!prev) return prev
      removed = prev.find((i) => i.type === 'comment' && i.comment.id === commentId)
      return prev.filter((i) => i !== removed)
    })
    const { error } = await supabase.from('comments').delete().eq('id', commentId)
    if (error) {
      setItems((prev) =>
        removed ? [...(prev ?? []), removed].sort((a, b) => a.at.localeCompare(b.at)) : prev,
      )
      return { error: error.message }
    }
    return { error: null }
  }, [])

  return { items, loading: items === null && !error, error, refresh, addComment, deleteComment }
}
