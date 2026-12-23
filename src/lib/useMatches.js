import { useCallback, useEffect, useState } from 'react'
import { MATCH_SELECT, supabase, watchTable } from './supabaseClient.js'

/** One tournament's matches, kept up to date in real time. */
export function useMatches (tournamentId) {
  const [state, setState] = useState({ matches: [], loadedFor: null, error: '' })

  const reload = useCallback(async () => {
    if (!tournamentId) return
    const { data, error } = await supabase
      .from('matches').select(MATCH_SELECT).eq('tournament_id', tournamentId)
      .order('round_order').order('slot_index')
    setState({ matches: data || [], loadedFor: tournamentId, error: error ? error.message : '' })
  }, [tournamentId])

  useEffect(() => {
    if (!tournamentId) return
    reload()
    return watchTable('matches', reload, `tournament_id=eq.${tournamentId}`)
  }, [tournamentId, reload])

  const loading = state.loadedFor !== tournamentId
  return { matches: loading ? [] : state.matches, loading, error: state.error, reload }
}
