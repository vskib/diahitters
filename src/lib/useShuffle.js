import { useCallback, useEffect, useRef, useState } from 'react'
import { plainError } from './errors.js'
import { isMissingTable, supabase, watchTable } from './supabaseClient.js'

const PLAIN_ERRORS = {
  42501: 'Check-in is closed right now.',
  23502: 'Choose a skill tier to check in.' // until 6_optional_skill.sql makes it optional
}

/**
 * The shuffle game's players and current draw, kept up to date in real time.
 * `missing` is true until 2_shuffle_draw.sql has been run; a draw then stays on this screen only.
 */
export function useShuffle () {
  const [players, setPlayers] = useState([])
  const [draw, setDraw] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadingPlayers, setLoadingPlayers] = useState(true)
  const [missing, setMissing] = useState(false)
  const [error, setError] = useState('')
  const latest = useRef(null)
  const saves = useRef({ version: 0, pending: 0, queue: Promise.resolve() })

  const loadPlayers = useCallback(async () => {
    const { data, error } = await supabase.from('shuffle_players').select('*').order('created_at')
    if (error) setError(plainError(error))
    else setPlayers(data)
    setLoadingPlayers(false)
  }, [])

  const loadDraw = useCallback(async () => {
    const { version } = saves.current
    const { data, error } = await supabase.from('shuffle_draw').select('draw').eq('id', 1).maybeSingle()
    setLoading(false)
    // A change made here in the meantime is newer than this answer.
    if (saves.current.pending || version !== saves.current.version) return
    if (error) {
      if (isMissingTable(error)) setMissing(true)
      else setError(plainError(error))
      return
    }
    latest.current = data?.draw || null
    setDraw(latest.current)
  }, [])

  useEffect(() => {
    loadPlayers()
    loadDraw()
    const stops = [watchTable('shuffle_players', loadPlayers), watchTable('shuffle_draw', loadDraw)]
    return () => stops.forEach(stop => stop())
  }, [loadPlayers, loadDraw])

  /** Runs a database call, shows its error if any, and refreshes the players. */
  const run = async request => {
    setError('')
    const { error } = await request
    if (error) setError(PLAIN_ERRORS[error.code] || plainError(error))
    await loadPlayers()
    return !error
  }

  /** Shows the changed draw at once and saves it, one save after another. */
  const updateDraw = change => {
    const next = change(latest.current)
    latest.current = next
    setDraw(next)
    if (missing) return
    const s = saves.current
    s.version++
    s.pending++
    s.queue = s.queue.then(async () => {
      const { error } = await supabase.from('shuffle_draw')
        .upsert({ id: 1, draw: next, updated_at: new Date().toISOString() })
      s.pending--
      if (error) setError(`The teams weren't saved. ${plainError(error)}`)
      if (!s.pending) loadDraw()
    })
  }

  return { players, draw, loading, loadingPlayers, missing, error, setError, run, updateDraw }
}
