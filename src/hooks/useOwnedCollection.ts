import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export type CollectionResult<T = null> = { data: T | null; error: string | null }

interface Options {
  /** Friendlier message for a unique-constraint violation (Postgres 23505). */
  duplicateMessage?: string
}

/**
 * A small per-user list stored in a Supabase table protected by RLS
 * (labels, team members). Loads on mount, creates and deletes optimistically.
 */
export function useOwnedCollection<T extends { id: string }>(
  table: string,
  columns: string,
  userId: string | null,
  { duplicateMessage }: Options = {},
) {
  const [items, setItems] = useState<T[]>([])

  useEffect(() => {
    if (!userId) return
    let stale = false
    supabase
      .from(table)
      .select(columns)
      .order('created_at')
      .then(({ data }) => {
        if (!stale && data) setItems(data as unknown as T[])
      })
    return () => {
      stale = true
    }
  }, [table, columns, userId])

  const create = useCallback(
    async (values: Omit<T, 'id'>): Promise<CollectionResult<T>> => {
      if (!userId) return { data: null, error: 'No session yet.' }
      const { data, error } = await supabase
        .from(table)
        .insert({ ...values, user_id: userId })
        .select(columns)
        .single()
      if (error) {
        const message = error.code === '23505' && duplicateMessage ? duplicateMessage : error.message
        return { data: null, error: message }
      }
      const item = data as unknown as T
      setItems((prev) => [...prev, item])
      return { data: item, error: null }
    },
    [table, columns, userId, duplicateMessage],
  )

  const remove = useCallback(
    async (id: string): Promise<CollectionResult> => {
      let removed: T | undefined
      setItems((prev) => {
        removed = prev.find((i) => i.id === id)
        return prev.filter((i) => i.id !== id)
      })
      const { error } = await supabase.from(table).delete().eq('id', id)
      if (error) {
        setItems((prev) => (removed ? [...prev, removed] : prev))
        return { data: null, error: error.message }
      }
      return { data: null, error: null }
    },
    [table],
  )

  return { items, create, remove }
}
