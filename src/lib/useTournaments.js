import { useCallback, useEffect, useState } from 'react'
import { plainError } from './errors.js'
import { supabase, watchTable } from './supabaseClient.js'

/** Every tournament, newest first, kept up to date in real time. */
export function useTournaments () {
  const [tournaments, setTournaments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    const { data, error } = await supabase
      .from('tournaments').select('*').order('created_at', { ascending: false })
    setError(plainError(error))
    if (data) setTournaments(data)
    setLoading(false)
  }, [])

  useEffect(() => {
    reload()
    return watchTable('tournaments', reload)
  }, [reload])

  return { tournaments, loading, error, reload }
}
