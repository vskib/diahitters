import { useCallback, useEffect, useState } from 'react'
import { plainError } from './errors.js'
import { isMissingTable, supabase, watchTable } from './supabaseClient.js'

/** One tournament's individual awards, kept up to date in real time. */
export function useAwards (tournamentId) {
  const [state, setState] = useState({ awards: [], loadedFor: null, error: '', missing: false })

  const reload = useCallback(async () => {
    if (!tournamentId) return
    const { data, error } = await supabase
      .from('awards').select('*').eq('tournament_id', tournamentId).order('created_at')
    const missing = isMissingTable(error)
    setState({ awards: data || [], loadedFor: tournamentId, missing, error: missing ? '' : plainError(error) })
  }, [tournamentId])

  useEffect(() => {
    if (!tournamentId) return
    reload()
    return watchTable('awards', reload, `tournament_id=eq.${tournamentId}`)
  }, [tournamentId, reload])

  const loading = state.loadedFor !== tournamentId
  return { ...state, awards: loading ? [] : state.awards, loading, reload }
}
