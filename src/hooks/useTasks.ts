import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Label, Task, TaskPriority, TaskStatus } from '../lib/types'

export interface NewTaskInput {
  title: string
  description?: string
  priority: TaskPriority
  due_date?: string | null
  status: TaskStatus
}

export type TaskPatch = Partial<Pick<Task, 'title' | 'description' | 'priority' | 'due_date' | 'status'>>

type Result = { error: string | null }

/** Tasks are always loaded with their labels through the task_labels join. */
const TASK_SELECT = '*, labels(id, name, color)'

export function useTasks(userId: string | null) {
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchTasks = useCallback(
    () => supabase.from('tasks').select(TASK_SELECT).order('created_at', { ascending: false }),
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
          status: input.status,
          user_id: userId,
        })
        .select(TASK_SELECT)
        .single()
      if (error) return { error: error.message }
      setTasks((prev) => [data as Task, ...prev])
      return { error: null }
    },
    [userId],
  )

  /**
   * Applies a partial update optimistically; restores the previous row and
   * returns the error if Supabase rejects it.
   */
  const updateTask = useCallback(async (taskId: string, patch: TaskPatch): Promise<Result> => {
    let previous: Task | undefined
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t
        previous = t
        return { ...t, ...patch }
      }),
    )
    const { error } = await supabase.from('tasks').update(patch).eq('id', taskId)
    if (error) {
      setTasks((prev) => prev.map((t) => (t.id === taskId && previous ? previous : t)))
      return { error: error.message }
    }
    return { error: null }
  }, [])

  const moveTask = useCallback(
    (taskId: string, status: TaskStatus) => updateTask(taskId, { status }),
    [updateTask],
  )

  /** Replaces a task's label set. Optimistic, with rollback on failure. */
  const setTaskLabels = useCallback(
    async (taskId: string, labels: Label[]): Promise<Result> => {
      if (!userId) return { error: 'No session yet.' }
      let previous: Label[] = []
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== taskId) return t
          previous = t.labels
          return { ...t, labels }
        }),
      )
      const { error: deleteError } = await supabase.from('task_labels').delete().eq('task_id', taskId)
      const { error: insertError } = deleteError
        ? { error: deleteError }
        : labels.length === 0
          ? { error: null }
          : await supabase
              .from('task_labels')
              .insert(labels.map((l) => ({ task_id: taskId, label_id: l.id, user_id: userId })))
      const failure = deleteError ?? insertError
      if (failure) {
        setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, labels: previous } : t)))
        return { error: failure.message }
      }
      return { error: null }
    },
    [userId],
  )

  /** Local-only: drop a deleted label from every task (the DB cascades). */
  const stripLabel = useCallback((labelId: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.labels.some((l) => l.id === labelId)
          ? { ...t, labels: t.labels.filter((l) => l.id !== labelId) }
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
    stripLabel,
    deleteTask,
  }
}
