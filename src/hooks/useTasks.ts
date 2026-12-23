import { useCallback, useEffect, useState } from 'react'
import { byPosition, positionAtEnd } from '../lib/position'
import { supabase } from '../lib/supabase'
import type { Task, TaskPriority } from '../lib/types'

export interface NewTaskInput {
  title: string
  description?: string
  priority: TaskPriority
  due_date?: string | null
  column_id: string
}

export type TaskPatch = Partial<
  Pick<Task, 'title' | 'description' | 'priority' | 'due_date' | 'column_id' | 'position'>
>

type Result = { error: string | null }

/** Tasks load with labels, assignees (via join tables) and a comment count. */
const TASK_SELECT =
  '*, labels(id, name, color), assignees:members(id, name, color), comments(count)'

/** Many-to-many relations on a task and the join table that backs each. */
type RelationKey = 'labels' | 'assignees'
const RELATIONS: Record<RelationKey, { table: string; fk: string }> = {
  labels: { table: 'task_labels', fk: 'label_id' },
  assignees: { table: 'task_assignees', fk: 'member_id' },
}

export function useTasks(userId: string | null) {
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchTasks = useCallback(
    () =>
      supabase
        .from('tasks')
        .select(TASK_SELECT)
        .order('position', { ascending: true })
        .order('created_at', { ascending: true }),
    [],
  )

  const applyResult = useCallback(({ data, error }: Awaited<ReturnType<typeof fetchTasks>>) => {
    if (error) {
      setError(error.message)
    } else {
      setTasks(data as Task[])
      setError(null)
    }
    setLoading(false)
  }, [])

  // Initial load; `loading` starts true so nothing is set synchronously here.
  useEffect(() => {
    if (!userId) return
    let stale = false
    fetchTasks().then((result) => {
      if (!stale) applyResult(result)
    })
    return () => {
      stale = true
    }
  }, [userId, fetchTasks, applyResult])

  const load = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    applyResult(await fetchTasks())
  }, [userId, fetchTasks, applyResult])

  // New tasks go to the bottom of their column, like Trello's "Add a card".
  const createTask = useCallback(
    async (input: NewTaskInput): Promise<Result> => {
      if (!userId) return { error: 'No session yet.' }
      const { data, error } = await supabase
        .from('tasks')
        .insert({
          title: input.title.trim(),
          description: input.description?.trim() || null,
          priority: input.priority,
          due_date: input.due_date || null,
          column_id: input.column_id,
          position: positionAtEnd(tasks.filter((t) => t.column_id === input.column_id)),
          user_id: userId,
        })
        .select(TASK_SELECT)
        .single()
      if (error) return { error: error.message }
      setTasks((prev) => [...prev, data as Task].sort(byPosition))
      return { error: null }
    },
    [userId, tasks],
  )

  /**
   * Applies a partial update optimistically; restores the previous row and
   * returns the error if Supabase rejects it.
   */
  const updateTask = useCallback(async (taskId: string, patch: TaskPatch): Promise<Result> => {
    let previous: Task | undefined
    setTasks((prev) =>
      prev
        .map((t) => {
          if (t.id !== taskId) return t
          previous = t
          return { ...t, ...patch }
        })
        .sort(byPosition),
    )
    const { error } = await supabase.from('tasks').update(patch).eq('id', taskId)
    if (error) {
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId && previous ? previous : t)).sort(byPosition),
      )
      return { error: error.message }
    }
    return { error: null }
  }, [])

  /** Drop handler: new column and/or new slot in one update. */
  const moveTask = useCallback(
    (taskId: string, columnId: string, position: number) =>
      updateTask(taskId, { column_id: columnId, position }),
    [updateTask],
  )

  /**
   * Replaces one of a task's many-to-many sets (labels or assignees). Only the
   * difference is written, so the activity triggers log exactly what changed.
   * Optimistic, with rollback.
   */
  const setRelation = useCallback(
    async <K extends RelationKey>(taskId: string, key: K, items: Task[K]): Promise<Result> => {
      if (!userId) return { error: 'No session yet.' }
      const { table, fk } = RELATIONS[key]
      // Read from the rendered list, not from inside the state updater: React
      // may run updaters later, which used to leave the diff below empty.
      const previous: Task[K] = tasks.find((t) => t.id === taskId)?.[key] ?? []
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, [key]: items } : t)))
      const before = new Set(previous.map((i) => i.id))
      const after = new Set(items.map((i) => i.id))
      const removed = [...before].filter((id) => !after.has(id))
      const added = [...after].filter((id) => !before.has(id))

      const deleteError =
        removed.length === 0
          ? null
          : (await supabase.from(table).delete().eq('task_id', taskId).in(fk, removed)).error
      const insertError =
        deleteError || added.length === 0
          ? null
          : (
              await supabase
                .from(table)
                .insert(added.map((id) => ({ task_id: taskId, [fk]: id, user_id: userId })))
            ).error
      const failure = deleteError ?? insertError
      if (failure) {
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? { ...t, [key]: previous } : t)),
        )
        return { error: failure.message }
      }
      return { error: null }
    },
    [userId, tasks],
  )

  const setTaskLabels = useCallback(
    (taskId: string, labels: Task['labels']) => setRelation(taskId, 'labels', labels),
    [setRelation],
  )
  const setTaskAssignees = useCallback(
    (taskId: string, assignees: Task['assignees']) => setRelation(taskId, 'assignees', assignees),
    [setRelation],
  )

  /** Local-only: drop a deleted label/member from every task (the DB cascades). */
  const stripRelated = useCallback((key: RelationKey, id: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t[key].some((i) => i.id === id) ? { ...t, [key]: t[key].filter((i) => i.id !== id) } : t,
      ),
    )
  }, [])

  /** Local-only: forget the tasks of a deleted column (the DB cascades). */
  const dropColumnTasks = useCallback((columnId: string) => {
    setTasks((prev) => prev.filter((t) => t.column_id !== columnId))
  }, [])

  /** Local-only: keep the card's comment badge in step with the timeline. */
  const adjustCommentCount = useCallback((taskId: string, delta: number) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? { ...t, comments: [{ count: Math.max(0, (t.comments?.[0]?.count ?? 0) + delta) }] }
          : t,
      ),
    )
  }, [])

  /** Removes the task optimistically; re-inserts it if the delete fails. */
  const deleteTask = useCallback(async (taskId: string): Promise<Result> => {
    let removed: Task | undefined
    let index = -1
    setTasks((prev) => {
      index = prev.findIndex((t) => t.id === taskId)
      removed = prev[index]
      return prev.filter((t) => t.id !== taskId)
    })
    const { error } = await supabase.from('tasks').delete().eq('id', taskId)
    if (error) {
      setTasks((prev) => {
        if (!removed) return prev
        const next = [...prev]
        next.splice(Math.max(index, 0), 0, removed)
        return next
      })
      return { error: error.message }
    }
    return { error: null }
  }, [])

  return {
    tasks,
    loading,
    error,
    reload: load,
    createTask,
    updateTask,
    moveTask,
    setTaskLabels,
    setTaskAssignees,
    stripRelated,
    dropColumnTasks,
    adjustCommentCount,
    deleteTask,
  }
}
