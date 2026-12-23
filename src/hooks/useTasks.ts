import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Task, TaskPriority, TaskStatus } from '../lib/types'

export interface NewTaskInput {
  title: string
  description?: string
  priority: TaskPriority
  due_date?: string | null
  status: TaskStatus
}

export function useTasks(userId: string | null) {
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    setError(null)
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .order('created_at', { ascending: false })
    if (error) {
      setError(error.message)
    } else {
      setTasks(data as Task[])
    }
    setLoading(false)
  }, [userId])

  useEffect(() => {
    void load()
  }, [load])

  const createTask = useCallback(
    async (input: NewTaskInput): Promise<{ error: string | null }> => {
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
        .select()
        .single()
      if (error) return { error: error.message }
      setTasks((prev) => [data as Task, ...prev])
      return { error: null }
    },
    [userId],
  )

  /**
   * Moves a task to another column. The UI updates immediately; if Supabase
   * rejects the change the previous status is restored and the error returned.
   */
  const moveTask = useCallback(
    async (taskId: string, status: TaskStatus): Promise<{ error: string | null }> => {
      let previous: TaskStatus | undefined
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== taskId) return t
          previous = t.status
          return { ...t, status }
        }),
      )
      const { error } = await supabase.from('tasks').update({ status }).eq('id', taskId)
      if (error) {
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId && previous ? { ...t, status: previous } : t)),
        )
        return { error: error.message }
      }
      return { error: null }
    },
    [],
  )

  return { tasks, loading, error, reload: load, createTask, moveTask }
}
