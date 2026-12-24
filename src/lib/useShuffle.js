import { useCallback, useEffect, useRef, useState } from 'react'
import { plainError } from './errors.js'
import { pop } from './pop.js'
import { isMissingTable, setupStep, supabase, watchTable } from './supabaseClient.js'

const PLAIN_ERRORS = {
  PGRST204: setupStep('20_shuffle_registration.sql'),
  PGRST205: setupStep('20_shuffle_registration.sql'),
  23502: 'Choose a skill tier to check in.' // until 6_optional_skill.sql makes it optional
}

/**
 * One shuffle game's players and current draw, kept up to date in real time.
 * Players without a game, or from before 20_shuffle_registration.sql, are always included.
 * `missing` is true until 2_shuffle_draw.sql has been run; a draw then stays on this screen only.
 */
export function useShuffle(event) {
  const [everyone, setPlayers] = useState([])
  const [lastDraw, setDraw] = useState(null)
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
    const { data, error } = await supabase
      .from('shuffle_draw')
      .select('draw')
      .eq('id', 1)
      .maybeSingle()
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

  const players = everyone.filter(p => !event || !p.tournament_id || p.tournament_id === event.id)
  // There is one saved draw, so one left from another game must not show up in this one.
  const forEvent = d => {
    if (!d || !event) return d
    const ours = d.event
      ? d.event === event.id
      : d.teams.flat().some(id => players.some(p => p.id === id))
    return ours ? d : null
  }

  const run = async (request, done) => {
    setError('')
    const { error } = await request
    if (!error && done) pop(...done)
    if (error) setError(PLAIN_ERRORS[error.code] || plainError(error))
    await loadPlayers()
    return !error
  }

  const updateDraw = (change, done) => {
    const next = { ...change(forEvent(latest.current)), event: event?.id }
    latest.current = next
    setDraw(next)
    if (missing) return
    const s = saves.current
    s.version++
    s.pending++
    s.queue = s.queue.then(async () => {
      const { error } = await supabase
        .from('shuffle_draw')
        .upsert({ id: 1, draw: next, updated_at: new Date().toISOString() })
      s.pending--
      if (error) setError(`The teams weren't saved. ${plainError(error)}`)
      else if (done) pop(...done)
      if (!s.pending) loadDraw()
    })
  }

  return {
    players,
    draw: forEvent(lastDraw),
    loading,
    loadingPlayers,
    missing,
    error,
    setError,
    run,
    updateDraw
  }
}
