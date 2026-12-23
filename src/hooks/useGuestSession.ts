import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type SessionState =
  | { status: 'loading'; userId: null; error: null }
  | { status: 'ready'; userId: string; error: null }
  | { status: 'error'; userId: null; error: string }

/**
 * Ensures there is a Supabase session. Reuses a persisted one, otherwise
 * signs in anonymously so every visitor gets a private guest account.
 */
export function useGuestSession(): SessionState {
  const [state, setState] = useState<SessionState>({ status: 'loading', userId: null, error: null })

  useEffect(() => {
    let cancelled = false

    async function ensureSession() {
      const { data, error } = await supabase.auth.getSession()
      if (cancelled) return
      if (error) {
        setState({ status: 'error', userId: null, error: error.message })
        return
      }
      if (data.session) {
        setState({ status: 'ready', userId: data.session.user.id, error: null })
        return
      }
      const { data: anon, error: anonError } = await supabase.auth.signInAnonymously()
      if (cancelled) return
      if (anonError || !anon.user) {
        setState({
          status: 'error',
          userId: null,
          error: anonError?.message ?? 'Could not start a guest session.',
        })
        return
      }
      setState({ status: 'ready', userId: anon.user.id, error: null })
    }

    void ensureSession()
    return () => {
      cancelled = true
    }
  }, [])

  return state
}
