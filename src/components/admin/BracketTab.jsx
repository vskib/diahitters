import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CalendarClock,
  Columns3,
  Flag,
  Loader2,
  Maximize,
  Minus,
  Monitor,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  Trophy,
  Undo2
} from '../icons.js'
import { plainError } from '../../lib/errors.js'
import { pop } from '../../lib/pop.js'
import { supabase, watchTable } from '../../lib/supabaseClient.js'
import { photoUrl, SHOW_ATHLETE_PHOTOS } from '../../lib/site.js'
import { useMatches } from '../../lib/useMatches.js'
import {
  createBracket,
  createKnockoutFromPools,
  matchCode,
  seedMap,
  waitingFor
} from '../../utils/bracket.js'
import { divisionLabel, formatDates, formatTime } from '../../utils/format.js'
import { bookings, findClashes } from '../../utils/schedule.js'
import { endPop, isWon, mainScore, resultText, scoringText } from '../../utils/scoring.js'
import ForfeitModal from '../ForfeitModal.jsx'
import { SkeletonCards } from '../Skeleton.jsx'
import { EmptyState, ErrorNote, Modal, ModalCancel, Segmented, StatusBadge } from '../ui.jsx'
import { daysToPlay, MoveMatchModal, RunningLateModal } from './ScheduleModals.jsx'

export default function BracketTab({ tournaments, loading }) {
  const [tournamentId, setTournamentId] = useState('')
  const [pickedDivision, setPickedDivision] = useState('')
  const [approved, setApproved] = useState([])
  const [seeding, setSeeding] = useState('')
  const [moving, setMoving] = useState(null) // a match, or 'late' for the whole day
  const [forfeiting, setForfeiting] = useState(null)
  const [error, setError] = useState('')

  const tournament =
    tournaments.find(t => t.id === tournamentId) ||
    tournaments.find(t => t.status === 'ONGOING') ||
    tournaments[0]
  const activeId = tournament?.id
  const {
    matches: allMatches,
    loading: loadingMatches,
    error: loadError,
    reload
  } = useMatches(activeId, supabase)

  const loadTeams = useCallback(async () => {
    if (!activeId) return
    const { data, error } = await supabase
      .from('teams')
      .select('*')
      .eq('tournament_id', activeId)
      .eq('payment_status', 'APPROVED')
      .order('created_at')
    if (error) setError(plainError(error))
    else setApproved(data)
  }, [activeId])

  useEffect(() => {
    setApproved([])
    loadTeams()
    return watchTable('teams', loadTeams)
  }, [loadTeams])

  if (loading)
    return <SkeletonCards count={4} className="grid lg:grid-cols-2 gap-[15px] sm:gap-6" />
  if (!tournament) return <EmptyState>Create a tournament first.</EmptyState>

  const division = tournament.divisions.includes(pickedDivision)
    ? pickedDivision
    : tournament.divisions[0]
  const teams = approved.filter(t => t.division === division && !t.withdrawn_at)
  const withdrawn = approved.filter(t => t.withdrawn_at).map(t => t.id)
  const matches = allMatches.filter(m => m.division === division)
  const pools = matches.filter(m => m.round_name.startsWith('Pool '))
  const poolsDone = pools.length > 0 && pools.every(m => m.status === 'FINISHED')
  const clashes = findClashes(allMatches)
  const isReady = m => m.team_a_id && m.team_b_id

  const run = async (request, done) => {
    const { error } = await request
    if (!error && done) pop(...done)
    setError(plainError(error))
    reload()
  }

  const groups = [
    ['Live now', matches.filter(m => m.status === 'LIVE')],
    ['Ready to start', matches.filter(m => m.status === 'SCHEDULED' && isReady(m))],
    ['Waiting for teams', matches.filter(m => m.status === 'SCHEDULED' && !isReady(m))],
    ['Finished', matches.filter(m => m.status === 'FINISHED')]
  ]

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-[13px] sm:gap-4">
        <div className="min-w-0 max-w-full">
          {tournaments.length > 1 ? (
            <select
              aria-label="Tournament"
              className="dh-input !w-auto max-w-full !text-lg !font-bold"
              value={activeId}
              onChange={e => setTournamentId(e.target.value)}
            >
              {tournaments.map(t => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          ) : (
            <h2 className="text-xl leading-[26px] sm:text-2xl sm:leading-[31px] font-bold">
              {tournament.name}
            </h2>
          )}
          <p className="mt-[5px] text-[13px] leading-[19px] sm:text-sm sm:leading-[22px] font-medium text-muted">
            {tournament.format} · {formatDates(tournament)}
            {tournament.venue && ` · ${tournament.venue}`}
          </p>
        </div>
        <Segmented
          label="Division"
          value={division}
          onChange={setPickedDivision}
          options={tournament.divisions.map(d => ({ value: d, label: divisionLabel(d) }))}
        />
      </div>
      <ErrorNote>{error || loadError}</ErrorNote>
      {clashes.length > 0 && (
        <ErrorNote>
          <b>
            {clashes.length === 1 ? 'Two matches need' : 'Some matches need'} the same court at the
            same time.
          </b>{' '}
          Use Change time to move one of each pair:
          {clashes.slice(0, 5).map(([a, b]) => (
            <span key={a.id + b.id} className="block">
              Court {a.court_number}:{' '}
              {[a, b]
                .map(
                  m =>
                    `${divisionLabel(m.division)} ${matchCode(m)} at ${formatTime(m.scheduled_at)}`
                )
                .join(' and ')}
            </span>
          ))}
          {clashes.length > 5 && <span className="block">And {clashes.length - 5} more.</span>}
        </ErrorNote>
      )}
      {allMatches.length > 0 && (
        <div className="flex flex-wrap gap-2.5 [&>*]:flex-1 sm:[&>*]:flex-none">
          {daysToPlay(allMatches).length > 0 && (
            <button
              type="button"
              onClick={() => setMoving('late')}
              className="dh-btn-outline dh-btn-sm whitespace-nowrap"
            >
              <CalendarClock size={18} /> Running late
            </button>
          )}
          <a
            href={`/tv?tournament=${activeId}`}
            target="_blank"
            rel="noreferrer"
            className="dh-btn-outline dh-btn-sm whitespace-nowrap"
          >
            <Monitor size={18} /> TV scoreboard
          </a>
        </div>
      )}

      {loadingMatches && !loadError && (
        <SkeletonCards count={2} className="grid lg:grid-cols-2 gap-[15px] sm:gap-6" />
      )}
      {groups.map(
        ([title, list]) =>
          list.length > 0 && (
            <section key={title}>
              <h3 className="mb-3 text-base font-bold">{title}</h3>
              <div className="grid lg:grid-cols-2 gap-[15px] sm:gap-6 items-start">
                {list.map(m => (
                  <ScoreCard
                    key={m.id}
                    match={m}
                    tournament={tournament}
                    matches={matches}
                    ready={isReady(m)}
                    run={run}
                    onMove={() => setMoving(m)}
                    onForfeit={() => setForfeiting(m)}
                  />
                ))}
              </div>
            </section>
          )
      )}

      {poolsDone && (
        <SeedPanel
          eyebrow="Next stage"
          title="Pool play is finished"
          detail="The top two teams of each pool advance."
          label="Create knockout bracket"
          onClick={() => setSeeding('knockout')}
        />
      )}
      {!loadingMatches && (
        <SeedPanel
          eyebrow={
            { ONGOING: 'Tournament in progress', COMPLETED: 'Completed tournament' }[
              tournament.status
            ] || 'Upcoming tournament'
          }
          title={tournament.name}
          label={matches.length ? 'Seed again' : 'Auto-seed approved teams'}
          detail={
            <>
              {divisionLabel(division)} division ·{' '}
              <b className="font-semibold text-ink">{teams.length}</b> approved{' '}
              {teams.length === 1 ? 'team' : 'teams'}
              {teams.length < 2 && ' (at least 2 needed)'}
            </>
          }
          disabled={teams.length < 2}
          onClick={() => setSeeding('all')}
        />
      )}

      {moving === 'late' && (
        <RunningLateModal
          tournament={tournament}
          matches={allMatches}
          onClose={() => setMoving(null)}
          onSaved={() => {
            setMoving(null)
            reload()
          }}
        />
      )}
      {moving?.id && (
        <MoveMatchModal
          match={moving}
          onClose={() => setMoving(null)}
          onSaved={() => {
            setMoving(null)
            reload()
          }}
        />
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
      {seeding && (
        <SeedModal
          {...{ tournament, division, teams, matches, withdrawn }}
          booked={bookings(allMatches.filter(m => m.division !== division))}
          fromPools={seeding === 'knockout'}
          onClose={() => setSeeding('')}
          onSeeded={() => {
            setSeeding('')
            setError('')
            reload()
          }}
        />
      )}
    </div>
  )
}

function SeedPanel({ eyebrow, title, detail, label, disabled, onClick }) {
  return (
    <div className="dh-card flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-[15px] sm:gap-6 p-4 sm:px-6 sm:py-[22px]">
      <div className="flex flex-col sm:flex-row sm:items-center gap-[15px] sm:gap-6 min-w-0">
        {SHOW_ATHLETE_PHOTOS && (
          <span
            aria-hidden="true"
            className="block w-full h-[125px] sm:w-[164px] sm:h-[100px] shrink-0 rounded-[9px] bg-navy bg-no-repeat"
            style={{
              backgroundImage: photoUrl('team'),
              backgroundSize: 'max(100%, 187px) auto',
              backgroundPosition: '75% 6%'
            }}
          />
        )}
        <div className="min-w-0">
          <p className="text-[13px] leading-[18px] font-semibold text-royal">{eyebrow}</p>
          <h3 className="mt-[5px] text-xl leading-[26px] sm:text-[22px] sm:leading-[30px] font-bold break-words">
            {title}
          </h3>
          <p className="mt-[5px] text-sm leading-[21px] font-medium text-muted">{detail}</p>
        </div>
      </div>
      <button type="button" disabled={disabled} onClick={onClick} className="dh-btn-primary">
        <Shuffle size={20} /> {label}
      </button>
    </div>
  )
}

function ScoreCard({ match: m, tournament, matches, ready, run, onMove, onForfeit }) {
  const seeds = seedMap(
    matches.filter(x => x.round_name.startsWith('Pool ') === m.round_name.startsWith('Pool '))
  )
  const live = m.status === 'LIVE'
  const bump = (slot, delta) =>
    run(supabase.rpc('bump_score', { p_match: m.id, p_slot: slot, p_delta: delta }))
  const over = isWon(m.score_a, m.score_b, tournament, m)
  const best3 = tournament.best_of === 3
  const [scoreA, scoreB] = mainScore(m)
  const finish = () => {
    const early = tournament.points_to_win && !over
    if (
      early &&
      !window.confirm(
        `The rule is "${scoringText(tournament)}", and this score hasn't reached it. End the ${best3 ? 'set' : 'match'} anyway? If a team didn't show up, use Forfeit instead.`
      )
    )
      return
    run(
      supabase.rpc('finish_match', { p_match: m.id }),
      endPop(m, tournament, m.score_a, m.score_b)
    )
  }
  const setStatus = (status, ...done) =>
    run(supabase.from('matches').update({ status }).eq('id', m.id), done)
  const sides = [
    { slot: 'A', id: m.team_a_id, team: m.team_a, score: scoreA },
    { slot: 'B', id: m.team_b_id, team: m.team_b, score: scoreB }
  ]

  const winner =
    m.status === 'FINISHED' && sides.find(s => s.id && s.id === m.winner_id)?.team?.team_name

  return (
    <article className="dh-card min-w-0">
      <div className="flex items-center justify-between gap-2 px-4 py-[13px] sm:px-6 sm:py-[18px] border-b border-line text-[13px] sm:text-sm font-medium text-muted">
        <span className="flex flex-wrap items-center gap-x-[7px] sm:gap-x-2.5">
          <Columns3 size={20} className="shrink-0 text-royal" />{' '}
          <b className="text-[15px] leading-[21px] sm:text-base sm:leading-6 text-ink">
            Court {m.court_number || 'TBA'}
          </b>{' '}
          · {matchCode(m)} · {formatTime(m.scheduled_at)}
        </span>
        <StatusBadge status={m.status} />
      </div>
      <div className="px-[15px] py-[17px] sm:px-6 sm:py-[23px] space-y-3.5 sm:space-y-[19px]">
        {sides.map(({ slot, id, team, score }) => {
          const name = team?.team_name || waitingFor(m, slot, matches)
          const won = Boolean(id) && m.winner_id === id
          return (
            <div key={slot} className="flex items-center gap-2 sm:gap-[13px] min-h-[44px]">
              <span className="grid place-items-center w-[26px] h-7 sm:w-8 sm:h-8 shrink-0 rounded-[7px] border border-line bg-paper text-[13px] sm:text-sm font-semibold text-muted">
                {seeds[id] || '–'}
              </span>
              <span
                className={`flex-1 min-w-0 truncate ${team ? 'text-[15px] sm:text-[19px] sm:leading-[26px] font-semibold' : 'text-sm text-muted'}`}
              >
                {name}
              </span>
              {won && <Trophy size={17} className="text-royal" aria-label="Winner" />}
              {live && (
                <button
                  type="button"
                  onClick={() => bump(slot, -1)}
                  disabled={score === 0}
                  aria-label={`Take a point from ${name}`}
                  className="grid place-items-center w-11 h-11 shrink-0 rounded-[10px] border border-[#C5D3E8] text-royal hover:border-royal disabled:opacity-40"
                >
                  <Minus size={22} />
                </button>
              )}
              <span className="w-[33px] sm:w-[54px] shrink-0 text-center text-[23px] leading-[29px] sm:text-[29px] sm:leading-9 font-bold text-navy tabular-nums">
                {m.status === 'SCHEDULED' ? '–' : score}
              </span>
              {live && (
                <button
                  type="button"
                  onClick={() => bump(slot, 1)}
                  disabled={over}
                  aria-label={`Add a point to ${name}`}
                  className="grid place-items-center w-11 h-11 shrink-0 rounded-[10px] bg-royal text-white hover:bg-navy disabled:opacity-40"
                >
                  <Plus size={22} />
                </button>
              )}
            </div>
          )
        })}
      </div>
      {resultText(m) && (
        <p className="px-4 py-[13px] sm:px-6 border-t border-line text-sm font-medium tabular-nums">
          {resultText(m)}
        </p>
      )}
      {winner && (
        <p className="px-4 py-[13px] sm:px-6 border-t border-line text-sm leading-[21px] font-semibold text-[#087248]">
          {m.next_match_id ? `${winner} advances.` : `${winner} wins.`}
        </p>
      )}
      {(m.status !== 'FINISHED' || ready) && (
        <div className="flex flex-wrap gap-x-3 gap-y-2.5 px-4 py-[13px] sm:px-6 sm:py-4 border-t border-line">
          {live && (
            <>
              <button
                type="button"
                disabled={m.score_a === m.score_b}
                onClick={finish}
                className="dh-btn-soft flex-1"
              >
                <Trophy size={19} />{' '}
                {best3 ? `End set ${(m.set_scores?.length || 0) + 1}` : 'Mark winner'}
              </button>
              {m.set_scores?.length > 0 ? (
                <button
                  type="button"
                  disabled={m.score_a + m.score_b > 0}
                  onClick={() =>
                    run(supabase.rpc('undo_set', { p_match: m.id }), ['undo', 'Set undone'])
                  }
                  className="dh-btn-outline px-3.5"
                >
                  <Undo2 size={18} /> Undo set
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStatus('SCHEDULED', 'undo', 'Match set to not started')}
                  className="dh-btn-outline px-3.5"
                >
                  Not started
                </button>
              )}
              <Link
                to={`/score?tournament=${tournament.id}&match=${m.id}`}
                className="dh-btn-outline px-3.5"
              >
                <Maximize size={18} /> Full screen
              </Link>
              {scoringText(tournament) && (
                <p className="w-full text-[13px] leading-[18px] text-muted">
                  <b className="font-semibold text-ink">{scoringText(tournament)}.</b>
                  {over &&
                    ' Already won. ' +
                      (best3 ? 'End the set to go on.' : 'Mark the winner to finish it.')}
                </p>
              )}
              {m.score_a === m.score_b && (
                <p className="w-full text-[13px] leading-[18px] text-muted">
                  Break the tie before {best3 ? 'ending the set' : 'marking a winner'}.
                </p>
              )}
            </>
          )}
          {m.status === 'SCHEDULED' && ready && (
            <button
              type="button"
              onClick={() =>
                setStatus('LIVE', 'play', 'Match started', `Court ${m.court_number || 'TBA'}`)
              }
              className="dh-btn-soft flex-1"
            >
              <Play size={18} /> Start match
            </button>
          )}
          {m.status !== 'FINISHED' && (
            <button type="button" onClick={onMove} className="dh-btn-outline px-3.5">
              <CalendarClock size={18} /> Change time
            </button>
          )}
          {m.status !== 'FINISHED' && ready && (
            <button type="button" onClick={onForfeit} className="dh-btn-outline px-3.5">
              <Flag size={18} /> Forfeit
            </button>
          )}
          {m.status === 'FINISHED' && (
            <button
              type="button"
              onClick={() =>
                run(supabase.rpc('reopen_match', { p_match: m.id }), [
                  'undo',
                  m.by_forfeit ? 'Forfeit undone' : 'Match reopened'
                ])
              }
              className="dh-btn-outline flex-1"
            >
              <RotateCcw size={18} /> {m.by_forfeit ? 'Undo forfeit' : 'Reopen to fix the score'}
            </button>
          )}
        </div>
      )}
    </article>
  )
}

function SeedModal({
  tournament,
  division,
  teams,
  matches,
  withdrawn,
  booked,
  fromPools,
  onClose,
  onSeeded
}) {
  const [start, setStart] = useState(
    `${(fromPools && tournament.end_date) || tournament.date || new Date().toLocaleDateString('en-CA')}T${fromPools ? '13:00' : tournament.start_time?.slice(0, 5) || '08:00'}`
  )
  const [courts, setCourts] = useState(2)
  const [minutes, setMinutes] = useState(90)
  const [order, setOrder] = useState('registration')
  const [ranks, setRanks] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const seeded =
    order === 'random' ? [...teams].sort((a, b) => (ranks[a.id] ?? 1) - (ranks[b.id] ?? 1)) : teams
  const drawSeeds = () => setRanks(Object.fromEntries(teams.map(t => [t.id, Math.random()])))
  const replacing = fromPools
    ? matches.some(m => !m.round_name.startsWith('Pool '))
    : matches.length > 0

  const submit = async e => {
    e.preventDefault()
    setError('')
    setSaving(true)
    const timing = {
      start: `${start}:00+08:00`,
      courts: Number(courts),
      minutes: Number(minutes),
      booked
    }
    const rows = fromPools
      ? createKnockoutFromPools(
          matches.filter(m => m.round_name.startsWith('Pool ')),
          timing,
          withdrawn
        )
      : createBracket(
          tournament.format,
          seeded.map(t => t.id),
          timing
        )
    if (!rows.length) {
      setSaving(false)
      return setError("At least 2 teams that haven't withdrawn are needed.")
    }
    const { error } = await supabase.rpc('replace_matches', {
      p_tournament_id: tournament.id,
      p_division: division,
      p_matches: rows,
      p_keep_pools: fromPools
    })
    setSaving(false)
    if (error) return setError(plainError(error))
    pop('shuffle', 'Bracket ready', `${rows.length} matches created`)
    onSeeded()
  }

  return (
    <Modal
      title={fromPools ? 'Create knockout bracket' : 'Auto-seed approved teams'}
      onClose={onClose}
      footer={
        <>
          <ModalCancel />
          <button
            type="submit"
            form="seed-form"
            disabled={saving}
            className={replacing ? 'dh-btn-red' : 'dh-btn-primary'}
          >
            {saving ? <Loader2 size={18} className="animate-spin" /> : <Shuffle size={18} />}{' '}
            {replacing ? 'Replace matches' : 'Create matches'}
          </button>
        </>
      }
    >
      <form id="seed-form" onSubmit={submit} className="space-y-5">
        <p className="text-sm leading-[22px] text-muted">
          {tournament.name} · {divisionLabel(division)} division ·{' '}
          {fromPools ? 'top two of each pool' : `${teams.length} teams · ${tournament.format}`}
        </p>
        {!fromPools && (
          <div className="space-y-3">
            <label className="block">
              <span className="dh-label">Seed order</span>
              <select
                className="dh-input"
                value={order}
                onChange={e => {
                  setOrder(e.target.value)
                  drawSeeds()
                }}
              >
                <option value="registration">Order of registration</option>
                <option value="random">Random draw</option>
              </select>
            </label>
            <ol
              aria-label="Seeds"
              className="grid sm:grid-cols-2 gap-2 max-h-[240px] overflow-y-auto"
            >
              {seeded.map((t, i) => (
                <li
                  key={t.id}
                  className="flex items-center gap-[7px] min-w-0 h-11 px-[9px] rounded-[9px] border border-line bg-paper text-sm font-semibold"
                >
                  <span className="grid place-items-center min-w-[24px] h-6 shrink-0 rounded-md bg-mist text-xs font-bold text-royal">
                    {i + 1}
                  </span>
                  <span className="truncate">{t.team_name}</span>
                </li>
              ))}
            </ol>
            {order === 'random' && (
              <button type="button" onClick={drawSeeds} className="dh-btn-soft dh-btn-sm">
                <Shuffle size={17} /> Draw again
              </button>
            )}
          </div>
        )}
        <div className="grid sm:grid-cols-3 gap-4">
          <label className="block">
            <span className="dh-label">First match (PHT)</span>
            <input
              type="datetime-local"
              required
              className="dh-input"
              value={start}
              onChange={e => setStart(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="dh-label">Courts</span>
            <input
              type="number"
              min="1"
              max="20"
              required
              className="dh-input"
              value={courts}
              onChange={e => setCourts(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="dh-label">Minutes per match</span>
            <input
              type="number"
              min="10"
              max="240"
              required
              className="dh-input"
              value={minutes}
              onChange={e => setMinutes(e.target.value)}
            />
          </label>
        </div>
        {booked.length > 0 && (
          <p className="text-sm leading-[22px] text-muted">
            Matches go around the courts other divisions already have, so some may start later.
          </p>
        )}
        {replacing && (
          <ErrorNote>
            This deletes this division's current {fromPools ? 'knockout matches' : 'matches'}, with
            their scores and player stats.
          </ErrorNote>
        )}
        <ErrorNote>{error}</ErrorNote>
      </form>
    </Modal>
  )
}
