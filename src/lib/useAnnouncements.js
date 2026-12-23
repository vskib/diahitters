import { useCallback, useEffect, useState } from 'react'
import { isMissingTable, supabase, watchTable } from './supabaseClient.js'

/** The organizers' announcements, newest first, kept up to date in real time. */
export function useAnnouncements () {
  const [state, setState] = useState({ announcements: [], loading: true, error: '', missing: false })

  const reload = useCallback(async () => {
    const { data, error } = await supabase
      .from('announcements').select('*').order('created_at', { ascending: false })
    const missing = isMissingTable(error)
    setState({ announcements: data || [], loading: false, missing, error: error && !missing ? error.message : '' })
  }, [])

  useEffect(() => {
    reload()
    return watchTable('announcements', reload)
  }, [reload])

  return { ...state, reload }
}
