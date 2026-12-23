import { useCallback, useEffect, useState } from 'react'
import { byPosition, positionAtEnd } from '../lib/position'
import { supabase } from '../lib/supabase'
import { DEFAULT_COLUMNS, SWATCH_COLORS, type BoardColumn } from '../lib/types'

type Result = { error: string | null }
export type ColumnPatch = Partial<Pick<BoardColumn, 'title' | 'position' | 'is_done'>>

const COLUMN_SELECT = 'id, title, color, position, is_done'

/** The user's board columns, ordered. Seeds the defaults for a new guest. */
export function useColumns(userId: string | null) {
  const [columns, setColumns] = useState<BoardColumn[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!userId) return
    let stale = false
    async function load() {
      let { data, error } = await supabase.from('columns').select(COLUMN_SELECT).order('position')
      if (stale) return
      if (!error && data && data.length === 0) {
        ;({ data, error } = await supabase
          .from('columns')
          .insert(DEFAULT_COLUMNS.map((c) => ({ ...c, user_id: userId })))
          .select(COLUMN_SELECT)
          .order('position'))
        if (stale) return
      }
      if (error) setError(error.message)
      else {
        setColumns((data ?? []) as BoardColumn[])
        setError(null)
      }
      setLoading(false)
    }
    void load()
    return () => {
      stale = true
    }
  }, [userId])

  const createColumn = useCallback(
    async (title: string): Promise<Result> => {
      if (!userId) return { error: 'No session yet.' }
      const { data, error } = await supabase
        .from('columns')
        .insert({
          title: title.trim(),
          color: SWATCH_COLORS[columns.length % SWATCH_COLORS.length],
          position: positionAtEnd(columns),
          user_id: userId,
        })
        .select(COLUMN_SELECT)
        .single()
      if (error) return { error: error.message }
      setColumns((prev) => [...prev, data as BoardColumn].sort(byPosition))
      return { error: null }
    },
    [userId, columns],
  )

  /** Optimistic rename / reorder / done-toggle, rolled back if Supabase rejects it. */
  const updateColumn = useCallback(
    async (columnId: string, patch: ColumnPatch): Promise<Result> => {
      const previous = columns.find((c) => c.id === columnId)
      if (!previous) return { error: 'That column no longer exists.' }
      setColumns((prev) =>
        prev.map((c) => (c.id === columnId ? { ...c, ...patch } : c)).sort(byPosition),
      )
      const { error } = await supabase.from('columns').update(patch).eq('id', columnId)
      if (error) {
        setColumns((prev) => prev.map((c) => (c.id === columnId ? previous : c)).sort(byPosition))
        return { error: error.message }
      }
      return { error: null }
    },
    [columns],
  )

  /** Deletes the column; the database cascades to its tasks. */
  const deleteColumn = useCallback(async (columnId: string): Promise<Result> => {
    const { error } = await supabase.from('columns').delete().eq('id', columnId)
    if (error) return { error: error.message }
    setColumns((prev) => prev.filter((c) => c.id !== columnId))
    return { error: null }
  }, [])

  return { columns, loading, error, createColumn, updateColumn, deleteColumn }
}
