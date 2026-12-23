import { useCallback } from 'react'
import type { Label } from '../lib/types'
import { useOwnedCollection } from './useOwnedCollection'

export function useLabels(userId: string | null) {
  const { items, create, remove } = useOwnedCollection<Label>('labels', 'id, name, color', userId, {
    duplicateMessage: 'You already have a label with that name.',
  })
  const createLabel = useCallback(
    (name: string, color: string) => create({ name: name.trim(), color }),
    [create],
  )
  return { labels: items, createLabel, deleteLabel: remove }
}
