import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  Clock,
  Columns3,
  Loader2,
  Plus,
  Search,
  Ticket,
  Trophy
} from '../components/icons.js'
import { plainError } from '../lib/errors.js'
import { isMissingFunction, setupStep, supabase } from '../lib/supabaseClient.js'
import { useMatches } from '../lib/useMatches.js'
import { useMyTeams } from '../lib/myTeams.js'
import { useTournaments } from '../lib/useTournaments.js'
import { matchCode, waitingFor } from '../utils/bracket.js'
import { divisionLabel, formatDateTime, formatWhen, manilaToday } from '../utils/format.js'
import { opponentSlot, startsIn, teamRoad } from '../utils/road.js'
import { mainScore, scoreText, setsText } from '../utils/scoring.js'
import { SkeletonCards } from '../components/Skeleton.jsx'
import { dayEvent, matchEvent } from '../utils/calendar.js'
import AddToCalendar from '../components/AddToCalendar.jsx'
import TeamStatusNote from '../components/TeamStatusNote.jsx'
import TicketModal from '../components/TicketModal.jsx'
import {
  EmptyState,
  ErrorNote,
  IconInput,
  PageTitle,
  PhotoBanner,
  StatusBadge
} from '../components/ui.jsx'

const NOT_FOUND = code => `No team found for ${code}. Check the code and try again.`

export default function MyTeamPage({ isAdmin }) {
  const { codes, use, forget } = useMyTeams()
  const [adding, setAdding] = useState(false)
  const code = codes[0]
  const { team, error, loading, reload } = useTeam(code)

  const add = async value => {
    const { data, error } = await supabase.rpc('my_team', { p_code: value })
    if (error) return isMissingFunction(error) ? missing(isAdmin) : plainError(error)
    if (!data) return NOT_FOUND(value.toUpperCase())
    use(data.code)
    setAdding(false)
  }

  if (!code || adding) return <AddTeam onAdd={add} onCancel={code && (() => setAdding(false))} />

  return (
    <div className="dh-page pt-[22px] pb-10 sm:pt-10 sm:pb-14">
      <PageTitle
        aside={
          <div className="flex w-full sm:w-auto gap-2.5">
            {codes.length > 1 && (
              <select
                aria-label="Team"
                className="dh-input min-w-0"
                value={code}
                onChange={e => use(e.target.value)}
              >
                {codes.map(c => (
                  <option key={c} value={c}>
                    {c === team?.code ? `${team.team_name} (${c})` : c}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="dh-btn-outline whitespace-nowrap"
            >
              <Plus size={18} /> Add a team
            </button>
          </div>
        }
      >
        My team
      </PageTitle>
      {error && (
        <div className="mb-5">
          <ErrorNote>{isMissingFunction(error) ? missing(isAdmin) : plainError(error)}</ErrorNote>
        </div>
      )}
      {loading ? (
        <SkeletonCards count={2} className="grid lg:grid-cols-2 gap-[14px] md:gap-[22px]" />
      ) : team ? (
        <Team key={team.code} {...{ team, isAdmin, reload }} />
      ) : (
        !error && <EmptyState>{NOT_FOUND(code)}</EmptyState>
      )}
      <p className="mt-6 text-sm text-muted">
        This device remembers {code}.{' '}
        <button type="button" onClick={() => forget(code)} className="dh-link min-h-[44px]">
          Remove it from this device
        </button>
      </p>
    </div>
  )
}

const missing = isAdmin =>
  isAdmin ? setupStep('12_my_team.sql') : "This page isn't ready yet. Use Check Status for now."

/** The team behind a tracking code. Checked again every minute, because visitors get no live team updates. */
function useTeam(code) {
  const [state, setState] = useState({ code: null, team: null, error: null })
  const reload = useCallback(async () => {
    if (!code) return
    const { data, error } = await supabase.rpc('my_team', { p_code: code })
    setState(s => ({ code, team: data || (error && s.code === code ? s.team : null), error }))
  }, [code])
  useEffect(() => {
    reload()
    const timer = setInterval(reload, 60000)
    return () => clearInterval(timer)
  }, [reload])
  const loading = Boolean(code) && state.code !== code
  return { team: loading ? null : state.team, error: loading ? null : state.error, loading, reload }
}

function AddTeam({ onAdd, onCancel }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const submit = async e => {
    e.preventDefault()
    if (!code.trim()) return setError('Enter your tracking code.')
    setChecking(true)
    const problem = await onAdd(code.trim())
    if (problem) {
      setError(problem)
      setChecking(false)
    }
  }
  return (
    <div className="max-w-[784px] mx-auto px-4 sm:px-6 pt-7 pb-8 sm:pt-[86px] sm:pb-[60px]">
      <div className="dh-card !rounded-[15px] sm:!rounded-[18px] overflow-hidden">
        <PhotoBanner className="flex flex-col gap-3 sm:gap-2.5 px-[19px] py-[22px] sm:px-9 sm:py-8">
          <h1 className="dh-heading text-[34px] leading-[42px] sm:text-[44px] sm:leading-[54px]">
            My team
          </h1>
        </PhotoBanner>
        <form onSubmit={submit} className="px-[19px] py-[22px] sm:px-9 sm:py-8 space-y-4">
          <label htmlFor="team-code" className="block text-[15px] leading-[22px] text-muted">
            Enter your team's tracking code once. This device remembers it and shows your next
            match, court and time.
          </label>
          <IconInput
            id="team-code"
            icon={Search}
            className="font-semibold uppercase"
            placeholder="DH-0000"
            autoComplete="off"
            value={code}
            onChange={e => setCode(e.target.value)}
          />
          <ErrorNote>{error}</ErrorNote>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <button type="submit" disabled={checking} className="dh-btn-primary">
              Show my team{' '}
              {checking ? <Loader2 size={18} className="animate-spin" /> : <ArrowRight size={18} />}
            </button>
            {onCancel && (
              <button type="button" onClick={onCancel} className="dh-btn-outline !text-ink">
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>
      <p className="mt-[18px] sm:mt-6 text-center text-[13px] sm:text-sm text-muted">
        The code is on your ticket. Not registered yet?{' '}
        <Link to="/register" className="dh-link min-h-[44px]">
          Register your team
        </Link>
      </p>
    </div>
  )
}

function Team({ team, isAdmin, reload }) {
  const [showTicket, setShowTicket] = useState(false)
  const { tournaments } = useTournaments()
  const tournament = tournaments.find(t => t.id === team.tournament_id)
  const { matches: all, loading, error } = useMatches(team.tournament_id)
  const matches = all.filter(m => m.division === team.division)
  const approved = team.payment_status === 'APPROVED'
  const road = teamRoad(matches, team.team_id)
  const upcoming = [road.next, ...road.later].filter(
    m => m?.status === 'SCHEDULED' && m.scheduled_at
  )
  const events = upcoming.length
    ? upcoming.map(m =>
        matchEvent(m, {
          team: team.team_name,
          opponent: sideName(m, opponentSlot(m, team.team_id), matches),
          tournament
        })
      )
    : tournament && !matches.length && (tournament.end_date || tournament.date) >= manilaToday()
      ? [dayEvent(tournament)]
      : []
  const hasTicket = approved || team.payment_status === 'PENDING'

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] gap-[14px] md:gap-[22px] items-start">
      <div className="min-w-0">
        <section className="dh-card p-[18px] sm:p-6 space-y-4">
          <div className="flex max-[359px]:flex-col items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-[23px] leading-[29px] sm:text-[26px] sm:leading-8 font-bold break-words">
                {team.team_name}
              </h2>
              <p className="mt-1 text-sm leading-[21px] text-muted">
                {tournament?.name} · {divisionLabel(team.division)}
              </p>
              {tournament && (
                <p className="text-sm leading-[21px] text-muted">
                  {formatWhen(tournament)} · {tournament.venue || 'Venue to be announced'}
                </p>
              )}
            </div>
            <StatusBadge status={team.payment_status} />
          </div>
          {approved ? (
            <ul className="space-y-2 text-sm font-medium">
              <Done>Payment approved</Done>
              <Done>{team.player_count} players on the roster</Done>
              <Done ok={team.arrived}>
                {team.arrived
                  ? 'Checked in at the venue'
                  : 'Show your ticket at the desk when you arrive'}
              </Done>
            </ul>
          ) : (
            <TeamStatusNote team={team} isAdmin={isAdmin} onSent={reload} />
          )}
          {hasTicket && (
            <button
              type="button"
              onClick={() => setShowTicket(true)}
              className="dh-btn-outline w-full sm:w-auto"
            >
              <Ticket size={18} /> View ticket
            </button>
          )}
        </section>
      </div>

      {approved && (
        <div className="space-y-[14px] md:space-y-[22px] min-w-0 lg:row-span-2">
          <ErrorNote>{error}</ErrorNote>
          {loading ? (
            <SkeletonCards count={1} className="" />
          ) : road.next ? (
            <NextMatch match={road.next} {...{ team, matches }} />
          ) : (
            <EmptyState>
              <NoMatch road={road} matches={matches} />
            </EmptyState>
          )}
          {!loading && events.length > 0 && (
            <AddToCalendar events={events} className="dh-card p-[18px] sm:p-6" />
          )}
          {(road.later.length > 0 || road.path.length > 0) && (
            <section className="dh-card">
              <h2 className="px-[18px] sm:px-6 py-4 text-lg font-bold">
                {road.path.length ? 'Road to the final' : 'Then'}
              </h2>
              <ol>
                {road.later.map(m => (
                  <Step
                    key={m.id}
                    match={m}
                    text={`Against ${sideName(m, opponentSlot(m, team.team_id), matches)}`}
                  />
                ))}
                {road.path.map(({ match, slot }) => (
                  <Step
                    key={match.id}
                    match={match}
                    text={`If you win: against ${sideName(match, slot === 'A' ? 'B' : 'A', matches)}`}
                  />
                ))}
              </ol>
            </section>
          )}
          <Link
            to={`/brackets?tournament=${team.tournament_id}&division=${team.division}`}
            className="dh-link min-h-[44px] mr-6"
          >
            See the full bracket
          </Link>
          <Link to={`/history?team=${team.team_id}`} className="dh-link min-h-[44px]">
            Team history
          </Link>
        </div>
      )}
      {road.played.length > 0 && (
        <section className="dh-card min-w-0">
          <h2 className="px-[18px] sm:px-6 py-4 text-lg font-bold">Results</h2>
          <ul>
            {[...road.played].reverse().map(m => (
              <Result key={m.id} match={m} teamId={team.team_id} />
            ))}
          </ul>
        </section>
      )}
      {showTicket && (
        <TicketModal team={team.team_name} code={team.code} onClose={() => setShowTicket(false)} />
      )}
    </div>
  )
}

const sideName = (m, slot, matches) => {
  const name = (slot === 'A' ? m.team_a : m.team_b)?.team_name || waitingFor(m, slot, matches)
  return /^(Winner|Loser|To be)/.test(name) ? name[0].toLowerCase() + name.slice(1) : name
}

function Done({ ok = true, children }) {
  return (
    <li className={`flex items-center gap-2.5 ${ok ? '' : 'text-muted'}`}>
      <span
        className={`grid place-items-center w-6 h-6 shrink-0 rounded-full ${ok ? 'bg-royal text-white' : 'bg-[#E9EFF6] text-muted'}`}
      >
        {ok ? (
          <Check size={16} className="[&>path]:[stroke-width:64px]" aria-label="Done" />
        ) : (
          <Clock size={14} aria-label="Still to do" />
        )}
      </span>
      {children}
    </li>
  )
}

function NextMatch({ match: m, team, matches }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => tick(n => n + 1), 30000)
    return () => clearInterval(timer)
  }, [])
  const live = m.status === 'LIVE'
  const slot = opponentSlot(m, team.team_id)
  const [a, b] = slot === 'B' ? [m.score_a, m.score_b] : [m.score_b, m.score_a]
  const soon = startsIn(m.scheduled_at)
  return (
    <section className="dh-banner rounded-[13px] sm:rounded-[14px] p-[18px] sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold">
          {live ? 'You are playing now' : soon ? `You play ${soon}` : 'Your next match'}
        </p>
        {live && <StatusBadge status="LIVE" />}
      </div>
      <p className="dh-heading mt-2 text-[44px] leading-[50px] sm:text-[56px] sm:leading-[62px]">
        {m.court_number ? `Court ${m.court_number}` : 'Court TBA'}
      </p>
      {live ? (
        <p className="mt-1 text-[26px] leading-8 font-bold text-gold tabular-nums">
          {a} – {b}
        </p>
      ) : (
        <p className="mt-1 text-[21px] leading-7 font-bold text-gold">
          {m.scheduled_at ? formatDateTime(m.scheduled_at) : 'Time to be announced'}
        </p>
      )}
      {setsText(m) && <p className="mt-1 text-sm">{setsText(m)}</p>}
      <p className="mt-4 pt-4 border-t border-white/20 text-[15px] leading-[22px]">
        {matchCode(m)} against <b className="font-bold">{sideName(m, slot, matches)}</b>
      </p>
    </section>
  )
}

function Step({ match: m, text }) {
  return (
    <li className="flex items-center gap-3 px-[18px] sm:px-6 py-3.5 border-t border-rule">
      <span className="grid place-items-center w-10 h-10 shrink-0 rounded-[9px] bg-mist text-royal">
        {m.round_name === 'Final' ? <Trophy size={20} /> : <Columns3 size={20} />}
      </span>
      <div className="min-w-0">
        <p className="font-semibold">
          {matchCode(m)} · {m.scheduled_at ? formatDateTime(m.scheduled_at) : 'Time TBA'}
          {m.court_number ? ` · Court ${m.court_number}` : ''}
        </p>
        <p className="text-sm text-muted break-words">{text}</p>
      </div>
    </li>
  )
}

function Result({ match: m, teamId }) {
  const slot = opponentSlot(m, teamId)
  const [a, b] = mainScore(m)
  const won = m.winner_id === teamId
  return (
    <li className="flex items-center justify-between gap-3 px-[18px] sm:px-6 py-3.5 border-t border-rule">
      <div className="min-w-0">
        <p className="font-semibold break-words">
          {won ? 'Won' : 'Lost'} {m.by_forfeit && 'by forfeit '}against{' '}
          {(slot === 'A' ? m.team_a : m.team_b)?.team_name || 'another team'}
        </p>
        <p className="text-sm text-muted">
          {matchCode(m)}
          {setsText(m) && ` · ${setsText(m)}`}
        </p>
      </div>
      <span
        className={`shrink-0 rounded-[7px] px-2.5 py-1 font-bold tabular-nums ${won ? 'bg-royal text-white' : 'bg-[#EAF0F8] text-navy'}`}
      >
        {a === '–' ? scoreText(m) : slot === 'B' ? `${a}–${b}` : `${b}–${a}`}
      </span>
    </li>
  )
}

function NoMatch({ road, matches }) {
  if (road.champion)
    return (
      <>
        <b className="text-ink">You are the champions!</b> Congratulations from Diamond Hitters.
      </>
    )
  if (!road.played.length)
    return matches.length
      ? 'Your team has no match in this bracket.'
      : 'The bracket has not been drawn yet. Your matches appear here as soon as it is.'
  const pools = matches.filter(m => m.round_name.startsWith('Pool '))
  if (pools.length && pools.length === matches.length)
    return 'Your pool matches are done. The knockout is drawn once every pool match is finished.'
  return 'Your matches are finished. Thank you for playing!'
}
