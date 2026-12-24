import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Undo2 } from './icons.js'
import { plainError } from '../lib/errors.js'
import { isMissingFunction, setupStep, supabase } from '../lib/supabaseClient.js'
import { useWakeLock } from '../lib/useWakeLock.js'
import { matchCode } from '../utils/bracket.js'
import { divisionLabel } from '../utils/format.js'
import { STATS } from '../utils/stats.js'
import { SkeletonRows } from './Skeleton.jsx'
import { EmptyState, ErrorNote, Segmented } from './ui.jsx'

export default function StatSheet({ match: m, onClose }) {
  const [sheet, setSheet] = useState(null)
  const [error, setError] = useState('')
  const [teamId, setTeamId] = useState(m.team_a_id)
  const [playerId, setPlayerId] = useState('')
  const [pending, setPending] = useState([])
  const queue = useRef(Promise.resolve())
  const waiting = useRef(0)
  useWakeLock(m.status === 'LIVE')

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('stat_sheet', { p_match: m.id })
    if (error)
      return setError(
        isMissingFunction(error) ? setupStep('19_player_stats.sql') : plainError(error)
      )
    setSheet(data)
  }, [m.id])
  useEffect(() => {
    load()
  }, [load])

  // Taps are saved one after another, so Undo always takes back the last one.
  const send = (name, args, tap) => {
    waiting.current++
    setError('')
    if (tap) setPending(p => [...p, tap])
    queue.current = queue.current.then(async () => {
      const { error } = await supabase.rpc(name, args)
      if (error) setError(`That wasn't saved. ${plainError(error)}`)
      if (--waiting.current) return
      await load()
      if (!waiting.current) setPending([])
    })
  }

  const players = (sheet?.players || []).filter(p => p.team_id === teamId)
  const player = players.find(p => p.id === playerId)
  const count = (p, kind) =>
    p[kind] + pending.filter(t => t.player_id === p.id && t.kind === kind).length
  const label = p => `${p.number != null ? `#${p.number} ` : ''}${p.name}`
  const last = pending.at(-1) || sheet?.last
  const lastPlayer = last && sheet?.players.find(p => p.id === last.player_id)
  const add = kind => {
    send(
      'add_stat',
      { p_match: m.id, p_player: player.id, p_kind: kind },
      { player_id: player.id, kind }
    )
    setPlayerId('')
  }

  return (
    <div className="dh-page pt-[19px] pb-40 sm:pt-8 space-y-4">
      <button type="button" onClick={onClose} className="dh-link min-h-[44px]">
        <ArrowLeft size={18} /> All matches
      </button>
      <div>
        <h1 className="dh-h2">Player stats</h1>
        <p className="text-sm text-muted">
          Court {m.court_number || 'TBA'} · {divisionLabel(m.division)} {matchCode(m)}. Tap a
          player, then what they did.
        </p>
      </div>
      <Segmented
        full
        label="Team"
        value={teamId}
        onChange={id => {
          setTeamId(id)
          setPlayerId('')
        }}
        options={[
          [m.team_a_id, m.team_a],
          [m.team_b_id, m.team_b]
        ].map(([value, team]) => ({
          value,
          label: <span className="block truncate max-w-[40vw]">{team?.team_name}</span>
        }))}
      />
      <ErrorNote>{error}</ErrorNote>
      {!sheet ? (
        !error && <SkeletonRows />
      ) : players.length ? (
        <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {players.map(p => (
            <li key={p.id}>
              <button
                type="button"
                aria-pressed={p.id === playerId}
                onClick={() => setPlayerId(p.id)}
                className={`w-full h-full min-h-[84px] rounded-[11px] border p-3 text-left ${p.id === playerId ? 'border-royal bg-royal text-white' : 'border-field bg-white hover:border-royal'}`}
              >
                <span className="block text-[22px] leading-7 font-bold tabular-nums">
                  {p.number ?? '–'}
                </span>
                <span className="block font-semibold leading-5 break-words">{p.name}</span>
                <span className="mt-1 block text-[13px] leading-5 tabular-nums">
                  {STATS.map(s => `${s.short} ${count(p, s.kind)}`).join(' · ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState>This team has no players on its roster.</EmptyState>
      )}

      <div className="fixed inset-x-0 bottom-0 z-30 bg-white border-t border-line shadow-[0_-4px_16px_rgba(0,19,46,.08)] dh-safe-bottom">
        <div className="dh-page py-3 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <p role="status" className="min-w-0 truncate text-sm font-medium">
              {player ? (
                <b className="font-semibold">{label(player)}</b>
              ) : lastPlayer ? (
                <>
                  Last: {STATS.find(s => s.kind === last.kind).label} by {label(lastPlayer)}
                </>
              ) : (
                'Choose a player'
              )}
            </p>
            <button
              type="button"
              disabled={!sheet?.last || pending.length > 0}
              onClick={() => {
                send('undo_stat', { p_id: sheet.last.id })
                setSheet(s => ({ ...s, last: null }))
              }}
              className="dh-btn-outline dh-btn-sm shrink-0"
            >
              <Undo2 size={17} /> Undo
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {STATS.map(s => (
              <button
                key={s.kind}
                type="button"
                disabled={!player}
                onClick={() => add(s.kind)}
                className="dh-btn-primary !min-h-[56px] !px-2 text-lg"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
