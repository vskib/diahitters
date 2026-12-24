import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowLeftRight,
  ChartColumn,
  Flag,
  Minus,
  Play,
  RotateCcw,
  Trophy,
  Undo2
} from '../components/icons.js'
import { plainError } from '../lib/errors.js'
import { pop } from '../lib/pop.js'
import { isMissingFunction, setupStep, supabase } from '../lib/supabaseClient.js'
import { useMatches } from '../lib/useMatches.js'
import { scoreQueue, useScoreQueue } from '../lib/useScoreQueue.js'
import { useTournaments } from '../lib/useTournaments.js'
import { useWakeLock } from '../lib/useWakeLock.js'
import { uuid } from '../lib/uuid.js'
import { matchCode } from '../utils/bracket.js'
import { divisionLabel, formatDateTime, hasTeams } from '../utils/format.js'
import {
  endPop,
  isWon,
  mainScore,
  resultText,
  scoreText,
  scoringText,
  setsText
} from '../utils/scoring.js'
import ForfeitModal from '../components/ForfeitModal.jsx'
import StatSheet from '../components/StatSheet.jsx'
import { SkeletonRows } from '../components/Skeleton.jsx'
import { EmptyState, ErrorNote, PageTitle, StatusBadge } from '../components/ui.jsx'

const message = error => (isMissingFunction(error) ? setupStep('13_sets.sql') : plainError(error))

export default function ScorePage() {
  const [params, setParams] = useSearchParams()
  const [error, setError] = useState('')
  const [forfeiting, setForfeiting] = useState(null)
  const { tournaments: all, loading: loadingTournaments, error: tournamentError } = useTournaments()
  const tournaments = all.filter(hasTeams)
  const tournament =
    tournaments.find(t => t.id === params.get('tournament')) ||
    tournaments.find(t => t.status === 'ONGOING') ||
    tournaments[0]
  const { matches, loading, error: matchError, reload } = useMatches(tournament?.id)
  const match = matches.find(m => m.id === params.get('match'))
  const open = id => setParams({ tournament: tournament.id, ...(id && { match: id }) })

  const { points } = useScoreQueue()
  const unsent = m => points.filter(p => p.match === m.id).length

  const start = async m => {
    const { error } = await supabase.rpc('start_match', { p_match: m.id, p_live: true })
    setError(error ? message(error) : '')
    if (error) return
    pop('play', 'Match started', m.court_number && `Court ${m.court_number}`)
    await reload()
    open(m.id)
  }

  if (match && match.status !== 'SCHEDULED' && params.get('view') === 'stats')
    return <StatSheet key={match.id} match={match} onClose={() => open()} />
  if (match && match.status !== 'SCHEDULED')
    return <TapScore key={match.id} {...{ match, tournament, reload }} onClose={() => open()} />

  const byTime = [...matches].sort((a, b) =>
    String(a.scheduled_at).localeCompare(String(b.scheduled_at))
  )
  const groups = [
    ['Live now', byTime.filter(m => m.status === 'LIVE')],
    ['Ready to start', byTime.filter(m => m.status === 'SCHEDULED' && m.team_a_id && m.team_b_id)],
    ['Finished', byTime.filter(m => m.status === 'FINISHED').reverse()]
  ]
  return (
    <div className="dh-page pt-[19px] pb-10 sm:pt-10 sm:pb-14">
      <PageTitle
        aside={
          tournaments.length > 1 && (
            <select
              aria-label="Tournament"
              className="dh-input !w-full sm:!w-auto max-w-full"
              value={tournament.id}
              onChange={e => setParams({ tournament: e.target.value })}
            >
              {tournaments.map(t => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )
        }
      >
        Keep score
      </PageTitle>
      <ErrorNote>{error || tournamentError || matchError}</ErrorNote>
      {loadingTournaments || (tournament && loading) ? (
        <SkeletonRows />
      ) : (
        <div className="mt-4 space-y-6">
          {groups.map(
            ([title, list]) =>
              list.length > 0 && (
                <section key={title}>
                  <h2 className="mb-3 text-base font-bold">{title}</h2>
                  <ul className="dh-card divide-y divide-rule">
                    {list.map(m => (
                      <li
                        key={m.id}
                        className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold break-words">
                            {m.team_a?.team_name} vs {m.team_b?.team_name}
                          </p>
                          <p className="text-[13px] leading-[19px] text-muted">
                            Court {m.court_number || 'TBA'} · {divisionLabel(m.division)}{' '}
                            {matchCode(m)} ·{' '}
                            {m.status === 'SCHEDULED'
                              ? m.scheduled_at
                                ? formatDateTime(m.scheduled_at)
                                : 'Time TBA'
                              : scoreText(m)}
                            {m.by_forfeit && scoreText(m) !== 'Forfeit' && ' · Won by forfeit'}
                          </p>
                          {unsent(m) > 0 && (
                            <p className="text-[13px] leading-[19px] font-semibold text-royal">
                              {countPoints(unsent(m))} on this phone not sent yet
                            </p>
                          )}
                        </div>
                        {m.status === 'SCHEDULED' ? (
                          <div className="flex gap-2.5 w-full sm:w-auto">
                            <button
                              type="button"
                              onClick={() => setForfeiting(m)}
                              className="dh-btn-outline dh-btn-sm flex-1 whitespace-nowrap"
                            >
                              <Flag size={17} /> Forfeit
                            </button>
                            <button
                              type="button"
                              onClick={() => start(m)}
                              className="dh-btn-primary dh-btn-sm flex-1 whitespace-nowrap"
                            >
                              <Play size={17} /> Start match
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap sm:flex-nowrap gap-2.5 w-full sm:w-auto">
                            {m.status === 'LIVE' && (
                              <button
                                type="button"
                                onClick={() => setForfeiting(m)}
                                className="dh-btn-outline dh-btn-sm flex-1 whitespace-nowrap"
                              >
                                <Flag size={17} /> Forfeit
                              </button>
                            )}
                            {scoreText(m) !== 'Forfeit' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setParams({
                                    tournament: tournament.id,
                                    match: m.id,
                                    view: 'stats'
                                  })
                                }
                                className="dh-btn-outline dh-btn-sm flex-1 whitespace-nowrap"
                              >
                                <ChartColumn size={17} /> Stats
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => open(m.id)}
                              className={`${m.status === 'LIVE' ? 'dh-btn-primary' : 'dh-btn-outline'} dh-btn-sm flex-1 whitespace-nowrap`}
                            >
                              {m.status === 'LIVE' ? 'Keep score' : 'View'}
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )
          )}
          {!groups.some(([, list]) => list.length) && (
            <EmptyState>No matches are ready to score yet.</EmptyState>
          )}
        </div>
      )}
      {forfeiting && (
        <ForfeitModal
          match={forfeiting}
          onClose={() => setForfeiting(null)}
          onSaved={() => {
            setForfeiting(null)
            setError('')
            reload()
          }}
        />
      )}
    </div>
  )
}

const countPoints = n => `${n} ${n === 1 ? 'point' : 'points'}`

function TapScore({ match: m, tournament, reload, onClose }) {
  const [error, setError] = useState('')
  const [swapped, setSwapped] = useState(false)
  const [taps, setTaps] = useState([])
  // Taps show at once. The database's score takes over again when every tap has been saved.
  const { points, problems, waiting } = useScoreQueue()
  const unsent = points.filter(p => p.match === m.id)
  const problem = problems[m.id]?.message
  const [local, setLocal] = useState(() => unsent.at(-1)?.score || null)
  const latest = useRef(local)
  useWakeLock(m.status === 'LIVE')
  const [a, b] = local || [m.score_a, m.score_b]
  const show = score => {
    latest.current = score
    setLocal(score)
  }

  const saved = Boolean(local) && !unsent.length
  useEffect(() => {
    if (!saved) return
    let current = true
    let timer
    const check = async () => {
      const ok = await reload()
      if (!current) return
      // Without an answer, the score on screen is still the right one.
      if (ok) show(null)
      else timer = setTimeout(check, 3000)
    }
    check()
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [saved, local, reload])

  const [busy, setBusy] = useState(false)
  const send = async (name, done) => {
    setBusy(true)
    const { error } = await supabase.rpc(name, { p_match: m.id })
    setError(error ? message(error) : '')
    if (!error && done) pop(...done)
    await reload()
    setBusy(false)
  }
  const change = (slot, delta) => {
    const [x, y] = latest.current || [m.score_a, m.score_b]
    if (delta > 0 && isWon(x, y, tournament, m)) return
    if (delta < 0 && !(slot === 'A' ? x : y)) return
    const score = slot === 'A' ? [x + delta, y] : [x, y + delta]
    show(score)
    scoreQueue.add({ id: uuid(), match: m.id, slot, delta, set: m.set_scores?.length || 0, score })
    return true
  }
  const tap = slot => {
    if (change(slot, 1)) setTaps(t => [...t, slot])
  }
  const canUndoSet = !local && !busy && !a && !b && m.set_scores?.length > 0
  const undo = () => {
    if (taps.length) {
      change(taps.at(-1), -1)
      setTaps(taps.slice(0, -1))
    } else send('undo_set', ['undo', 'Set undone'])
  }

  const offline = waiting && unsent.length > 0
  const discard = () => {
    if (
      !window.confirm(
        `Discard ${countPoints(unsent.length)}? The score goes back to the last saved one.`
      )
    )
      return
    setTaps([])
    scoreQueue.discard(m.id)
  }

  const best3 = tournament.best_of === 3
  const setNumber = (m.set_scores?.length || 0) + 1
  const won = isWon(a, b, tournament, m)
  const end = () => {
    if (
      tournament.points_to_win &&
      !won &&
      !window.confirm(
        `The rule is "${scoringText(tournament)}", and this score hasn't reached it. End the ${best3 ? 'set' : 'match'} anyway?`
      )
    )
      return
    setTaps([])
    send('finish_match', endPop(m, tournament, a, b))
  }

  const finished = m.status === 'FINISHED'
  const [mainA, mainB] = finished ? mainScore(m) : [a, b]
  const sides = [
    {
      slot: 'A',
      name: m.team_a?.team_name || 'Team A',
      score: mainA,
      id: m.team_a_id,
      color: 'bg-gold text-ink'
    },
    {
      slot: 'B',
      name: m.team_b?.team_name || 'Team B',
      score: mainB,
      id: m.team_b_id,
      color: 'bg-royal text-white'
    }
  ]
  if (swapped) sides.reverse()

  return (
    <div
      data-no-pull
      className="fixed inset-0 z-50 flex flex-col bg-midnight text-white dh-safe-top dh-safe-bottom pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
    >
      <header className="flex items-center gap-3 px-3 sm:px-5 py-2.5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Back to matches"
          className="grid place-items-center w-11 h-11 shrink-0 rounded-[9px] bg-white/10 hover:bg-white/20"
        >
          <ArrowLeft size={21} />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="truncate text-[17px] leading-6 font-bold">
            Court {m.court_number || 'TBA'} · {divisionLabel(m.division)} {matchCode(m)}
          </h1>
          <p
            role="status"
            className={`truncate text-[13px] leading-[18px] ${offline ? 'font-semibold text-gold' : 'text-slate-300'}`}
          >
            {offline ? (
              `No signal. ${countPoints(unsent.length)} kept on this phone.`
            ) : (
              <>
                {best3 && !finished ? `Set ${setNumber}. ` : ''}
                {(finished ? resultText(m) : setsText(m)) ||
                  scoringText(tournament) ||
                  'No point limit'}
              </>
            )}
          </p>
        </div>
        <StatusBadge status={m.status} />
      </header>
      {error && (
        <div className="px-3 pb-2.5">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      {problem && (
        <div className="flex flex-wrap items-center gap-2.5 px-3 pb-2.5">
          <div className="w-full sm:flex-1">
            <ErrorNote>{`${problem} ${countPoints(unsent.length)} not saved.`}</ErrorNote>
          </div>
          <button
            type="button"
            onClick={() => scoreQueue.retry(m.id)}
            className={`${FOOT} flex-1 sm:flex-none`}
          >
            Try again
          </button>
          <button type="button" onClick={discard} className={`${FOOT} flex-1 sm:flex-none`}>
            Discard
          </button>
        </div>
      )}

      <div className="flex-1 min-h-0 flex flex-col landscape:flex-row">
        {sides.map(s => (
          <div key={s.slot} className={`relative flex-1 min-h-0 min-w-0 ${s.color}`}>
            <button
              type="button"
              disabled={finished}
              onClick={() => tap(s.slot)}
              aria-label={`Add a point to ${s.name}. Score ${s.score}`}
              className="w-full h-full flex flex-col items-center justify-center gap-1 px-4 touch-manipulation select-none focus-visible:!outline-offset-[-6px]"
            >
              <span className="max-w-full truncate px-11 text-[22px] leading-7 sm:text-[30px] sm:leading-9 font-bold">
                {s.name}
              </span>
              <span className="dh-heading !font-black !leading-none text-[clamp(96px,24vh,260px)] tabular-nums">
                {s.score}
              </span>
              <span className="flex items-center gap-2 text-sm font-semibold">
                {finished
                  ? m.winner_id === s.id && (
                      <>
                        <Trophy size={18} /> Winner
                      </>
                    )
                  : 'Tap to add a point'}
              </span>
            </button>
            {!finished && (
              <button
                type="button"
                disabled={!s.score}
                onClick={() => {
                  change(s.slot, -1)
                  setTaps([])
                }}
                aria-label={`Take a point from ${s.name}`}
                className="absolute right-3 top-3 grid place-items-center w-11 h-11 rounded-[9px] border-[1.5px] border-current disabled:opacity-40"
              >
                <Minus size={21} />
              </button>
            )}
          </div>
        ))}
      </div>

      <footer className="grid grid-cols-3 gap-2.5 p-3 sm:px-5 [&>button]:px-2">
        {finished ? (
          <>
            <button type="button" onClick={() => send('reopen_match')} className={FOOT}>
              <RotateCcw size={18} /> Reopen
            </button>
            <button type="button" onClick={onClose} className="dh-btn-gold col-span-2">
              Choose another match
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={!taps.length && !canUndoSet}
              onClick={undo}
              className={FOOT}
            >
              <Undo2 size={18} /> {!taps.length && canUndoSet ? 'Undo set' : 'Undo'}
            </button>
            <button type="button" onClick={() => setSwapped(!swapped)} className={FOOT}>
              <ArrowLeftRight size={18} /> Swap
            </button>
            <button
              type="button"
              disabled={a === b || Boolean(local) || busy}
              onClick={end}
              className={won ? 'dh-btn-gold' : FOOT}
            >
              <Trophy size={18} /> End {best3 ? 'set' : 'match'}
            </button>
          </>
        )}
      </footer>
    </div>
  )
}

const FOOT =
  'dh-btn border border-white/50 text-white hover:bg-white/10 whitespace-nowrap max-[359px]:[&>svg]:hidden'
