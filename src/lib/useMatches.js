import { useCallback, useEffect, useState } from 'react'
import { plainError } from './errors.js'
import { MATCH_SELECT, publicClient, watchTable } from './supabaseClient.js'

/**
 * One tournament's matches, kept up to date in real time. Read as a visitor unless another client
 * is given, because signed-in accounts other than admins can't read team names directly.
 */
export function useMatches(tournamentId, client = publicClient) {
  const [state, setState] = useState({ matches: [], loadedFor: null, error: '' })

  const reload = useCallback(async () => {
    if (!tournamentId) return
    const { data, error } = await client
      .from('matches')
      .select(MATCH_SELECT)
      .eq('tournament_id', tournamentId)
      .order('round_order')
      .order('slot_index')
    // Keep showing the last scores when a reload fails, for example on weak venue wifi.
    setState(s => ({
      matches: data || (s.loadedFor === tournamentId ? s.matches : []),
      loadedFor: tournamentId,
      error: plainError(error)
    }))
    return !error
  }, [tournamentId, client])

  useEffect(() => {
    if (!tournamentId) return
    reload()
    return watchTable('matches', reload, `tournament_id=eq.${tournamentId}`)
  }, [tournamentId, reload])

  const loading = state.loadedFor !== tournamentId
  return { matches: loading ? [] : state.matches, loading, error: state.error, reload }
}
