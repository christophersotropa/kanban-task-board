import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Label } from '../lib/types'

type Result<T = void> = { data: T | null; error: string | null }

export function useLabels(userId: string | null) {
  const [labels, setLabels] = useState<Label[]>([])

  useEffect(() => {
    if (!userId) return
    let stale = false
    supabase
      .from('labels')
      .select('id, name, color')
      .order('created_at')
      .then(({ data }) => {
        if (!stale && data) setLabels(data as Label[])
      })
    return () => {
      stale = true
    }
  }, [userId])

  const createLabel = useCallback(
    async (name: string, color: string): Promise<Result<Label>> => {
      if (!userId) return { data: null, error: 'No session yet.' }
      const { data, error } = await supabase
        .from('labels')
        .insert({ name: name.trim(), color, user_id: userId })
        .select('id, name, color')
        .single()
      if (error) {
        const friendly = error.code === '23505' ? 'You already have a label with that name.' : error.message
        return { data: null, error: friendly }
      }
      setLabels((prev) => [...prev, data as Label])
      return { data: data as Label, error: null }
    },
    [userId],
  )

  const deleteLabel = useCallback(async (labelId: string): Promise<Result> => {
    let removed: Label | undefined
    setLabels((prev) => {
      removed = prev.find((l) => l.id === labelId)
      return prev.filter((l) => l.id !== labelId)
    })
    const { error } = await supabase.from('labels').delete().eq('id', labelId)
    if (error) {
      setLabels((prev) => (removed ? [...prev, removed] : prev))
      return { data: null, error: error.message }
    }
    return { data: null, error: null }
  }, [])

  return { labels, createLabel, deleteLabel }
}
