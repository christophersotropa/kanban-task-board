import { useCallback } from 'react'
import type { Member } from '../lib/types'
import { useOwnedCollection } from './useOwnedCollection'

export function useMembers(userId: string | null) {
  const { items, create, remove } = useOwnedCollection<Member>('members', 'id, name, color', userId)
  const createMember = useCallback(
    (name: string, color: string) => create({ name: name.trim(), color }),
    [create],
  )
  return { members: items, createMember, deleteMember: remove }
}
