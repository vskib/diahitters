import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle, ChevronDown, Flag, Phone, Printer, QrCode, Search, Undo2 } from '../icons.js'
import { plainError } from '../../lib/errors.js'
import { pop } from '../../lib/pop.js'
import { isMissingFunction, setupStep, supabase, watchTable } from '../../lib/supabaseClient.js'
import { useMatches } from '../../lib/useMatches.js'
import { divisionLabel, formatDate, formatDateTime, manilaToday } from '../../utils/format.js'
import { DrawnCheck, Leaving, SwapBlocks } from '../Motion.jsx'
import { SkeletonCards } from '../Skeleton.jsx'
import TicketScanner from '../TicketScanner.jsx'
import { EmptyState, ErrorNote, IconInput, StatusBadge } from '../ui.jsx'
import { PrintPage, ScoreSheets, TeamSheets } from './PrintSheets.jsx'

const GRID = 'grid lg:grid-cols-2 gap-4 items-start'
const byJersey = (a, b) =>
  (a.jersey_number ?? 999) - (b.jersey_number ?? 999) || a.player_name.localeCompare(b.player_name)

const defaultTournament = list =>
  list.find(t => t.status === 'ONGOING') ||
  list.filter(t => t.date >= manilaToday()).sort((a, b) => a.date.localeCompare(b.date))[0] ||
  list[0]

export default function TeamsTab({ tournaments, loading: loadingTournaments }) {
  const [params] = useSearchParams()
  const [search, setSearch] = useState(params.get('code') || '')
  const [picked, setPicked] = useState('')
  const [teams, setTeams] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState('')
  const [printing, setPrinting] = useState('')
  const [scanning, setScanning] = useState(false)
  const tournament = tournaments.find(t => t.id === picked) || defaultTournament(tournaments)
  const {
    matches,
    loading: loadingMatches,
    error: matchError
  } = useMatches(tournament?.id, supabase)

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('teams')
      .select('*, players:team_players(*)')
      .order('team_name')
    setError(plainError(error))
    if (data) setTeams(data.map(t => ({ ...t, players: [...t.players].sort(byJersey) })))
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
    return watchTable('teams', load)
  }, [load])

  const setArrived = async (team, arrived) => {
    setSaving(team.id)
    const { error } = await supabase
      .from('teams')
      .update({ arrived_at: arrived ? new Date().toISOString() : null })
      .eq('id', team.id)
    if (!error)
      pop(arrived ? 'check' : 'undo', arrived ? 'Team arrived' : 'Arrival undone', team.team_name)
    await load()
    setSaving('')
    if (error) setError(plainError(error))
    return plainError(error)
  }

  const setWithdrawn = async (team, withdrawn) => {
    if (
      withdrawn &&
      !window.confirm(
        `Withdraw ${team.team_name}? Every match they still have to play becomes a win by forfeit for the opponent. Finished results stay.`
      )
    )
      return
    setSaving(team.id)
    const { error } = await supabase.rpc('set_withdrawn', {
      p_team: team.id,
      p_withdrawn: withdrawn
    })
    if (!error)
      pop(
        withdrawn ? 'flag' : 'undo',
        withdrawn ? 'Team withdrawn' : 'Withdrawal undone',
        team.team_name
      )
    await load()
    setSaving('')
    setError(
      error ? (isMissingFunction(error) ? setupStep('16_forfeits.sql') : plainError(error)) : ''
    )
  }

  if (loading || loadingTournaments) return <SkeletonCards count={4} className={GRID} />
  if (!tournament) return <EmptyState>Create a tournament first.</EmptyState>

  const approved = teams.filter(t => t.payment_status === 'APPROVED')
  const here = approved.filter(t => t.tournament_id === tournament.id)
  const query = search.trim().toLowerCase()
  // A code finds its team in any tournament and with any payment status. A name looks in this tournament only.
  const byCode = teams.filter(t => t.tracking_code.toLowerCase() === query)
  const shown = !query
    ? here
    : byCode.length
      ? byCode
      : here.filter(t =>
          `${t.team_name} ${t.captain_name} ${t.tracking_code}`.toLowerCase().includes(query)
        )
  const needsSetup = teams.length > 0 && !('arrived_at' in teams[0])
  const toPlay = matches.filter(m => m.status !== 'FINISHED')
  const scanned = async code => {
    if (code.startsWith('SG-'))
      return { title: 'This is a shuffle game ticket.', detail: 'Scan it in the Shuffle Game tab.' }
    const team = teams.find(t => t.tracking_code === code)
    if (!team) return { title: `No team has the code ${code}.` }
    const title = `${team.team_name}:`
    if (team.tournament_id !== tournament.id)
      return { title, detail: 'this ticket is for a different tournament.' }
    if (team.payment_status !== 'APPROVED') return { title, detail: NOT_IN[team.payment_status] }
    if (team.withdrawn_at) return { title, detail: 'this team has withdrawn.' }
    if (team.arrived_at)
      return { title, detail: `already arrived ${formatDateTime(team.arrived_at)}.` }
    const problem = await setArrived(team, true)
    return problem ? { title, detail: problem } : { ok: true, title, detail: 'checked in.' }
  }
  const stopPrinting = () => setPrinting('')

  return (
    <div className="space-y-5 sm:space-y-6">
      <ErrorNote>{error || matchError}</ErrorNote>
      {needsSetup && (
        <ErrorNote>
          To mark arrivals, open supabase-updates/8_team_checkin.sql, paste it into the Supabase SQL
          Editor and run it. Then reload this page.
        </ErrorNote>
      )}

      <div className="grid md:grid-cols-2 gap-3 sm:gap-4">
        <label className="block">
          <span className="dh-label">Tournament</span>
          <select
            className="dh-input"
            value={tournament.id}
            onChange={e => {
              setPicked(e.target.value)
              setSearch('')
            }}
          >
            {tournaments.map(t => (
              <option key={t.id} value={t.id}>
                {t.name} · {formatDate(t.date)}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="dh-label">Ticket code or team name</span>
          <IconInput
            icon={Search}
            type="search"
            autoComplete="off"
            placeholder="DH-0000"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="dh-h2">
          {here.filter(t => t.arrived_at).length} of {here.length} teams arrived
        </h2>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={needsSetup || !here.length}
            onClick={() => setScanning(true)}
            className="dh-btn-primary dh-btn-sm"
          >
            <QrCode size={17} /> Scan tickets
          </button>
          <button
            type="button"
            disabled={!here.length}
            onClick={() => setPrinting('teams')}
            className="dh-btn-outline dh-btn-sm"
          >
            <Printer size={17} /> Print team list
          </button>
          <button
            type="button"
            disabled={loadingMatches}
            onClick={() => setPrinting('scores')}
            className="dh-btn-outline dh-btn-sm"
          >
            <Printer size={17} />{' '}
            {toPlay.length
              ? `Print ${toPlay.length} score ${toPlay.length === 1 ? 'sheet' : 'sheets'}`
              : 'Print blank score sheet'}
          </button>
        </div>
      </div>

      {shown.length ? (
        <ul className={GRID}>
          {shown.map(t => (
            <TeamCard
              key={t.id}
              team={t}
              open={byCode.length > 0}
              disabled={needsSetup || saving === t.id}
              onArrived={setArrived}
              onWithdrawn={setWithdrawn}
              elsewhere={
                t.tournament_id !== tournament.id &&
                (tournaments.find(x => x.id === t.tournament_id)?.name || 'another tournament')
              }
            />
          ))}
        </ul>
      ) : (
        <EmptyState>
          {query
            ? `No team matches "${search.trim()}".`
            : 'No approved teams yet. Teams appear here once you approve their payment.'}
        </EmptyState>
      )}

      {scanning && (
        <TicketScanner
          hint={`Point the camera at a team's ticket. They are marked as arrived for ${tournament.name}.`}
          onCode={scanned}
          onClose={() => setScanning(false)}
        />
      )}
      {printing && (
        <PrintPage key={printing} onDone={stopPrinting}>
          {printing === 'teams' ? (
            <TeamSheets tournament={tournament} teams={here} />
          ) : (
            <ScoreSheets tournament={tournament} matches={toPlay} teams={here} />
          )}
        </PrintPage>
      )}
    </div>
  )
}

const NOT_IN = {
  PENDING: "This team's payment hasn't been approved yet. Review it in Pending Payments.",
  REJECTED: "This team's payment was rejected.",
  WAITLISTED: 'This team is on the waitlist and has no spot yet.',
  OFFERED: 'This team was offered a spot but has not paid yet.'
}

function TeamCard({ team: t, open, elsewhere, disabled, onArrived, onWithdrawn }) {
  const approved = t.payment_status === 'APPROVED'
  return (
    <li
      className={`dh-card min-w-0 p-4 sm:p-6 space-y-4 ${t.arrived_at ? '!border-[#7CCBA5]' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg leading-6 font-bold break-words">{t.team_name}</h3>
          <p className="mt-0.5 text-sm font-medium text-muted">
            {divisionLabel(t.division)} · {t.tracking_code}
          </p>
        </div>
        {approved ? (
          <StatusBadge status={t.withdrawn_at ? 'REJECTED' : t.arrived_at ? 'APPROVED' : 'CLOSED'}>
            {t.withdrawn_at ? 'Withdrawn' : t.arrived_at ? 'Arrived' : 'Not here yet'}
          </StatusBadge>
        ) : (
          <StatusBadge status={t.payment_status} />
        )}
      </div>
      {elsewhere && <ErrorNote>This ticket is for a different tournament: {elsewhere}.</ErrorNote>}
      {!approved && <ErrorNote>{NOT_IN[t.payment_status]}</ErrorNote>}
      <p className="flex flex-wrap items-center gap-x-4 text-sm">
        <span>
          Captain: <b className="font-semibold">{t.captain_name}</b>
        </span>
        <a href={`tel:${t.contact_number.replace(/[^\d+]/g, '')}`} className="dh-link min-h-[44px]">
          <Phone size={16} /> {t.contact_number}
        </a>
      </p>
      {approved && !t.withdrawn_at && (
        <SwapBlocks>
          {t.arrived_at ? (
            <Leaving
              key="arrived"
              delay={0.14}
              className="flex flex-wrap items-center justify-between gap-3"
            >
              <p className="flex items-center gap-2 text-sm font-semibold text-[#006444]">
                <DrawnCheck /> Arrived {formatDateTime(t.arrived_at)}
              </p>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onArrived(t, false)}
                className="dh-btn-outline dh-btn-sm"
              >
                <Undo2 size={17} /> Undo
              </button>
            </Leaving>
          ) : (
            <Leaving key="mark">
              <button
                type="button"
                disabled={disabled}
                onClick={() => onArrived(t, true)}
                className="dh-btn-green w-full"
              >
                <CheckCircle size={18} /> Mark as arrived
              </button>
            </Leaving>
          )}
        </SwapBlocks>
      )}
      <details open={open} className="group border-t border-rule pt-1">
        <summary className="flex items-center justify-between min-h-[44px] cursor-pointer list-none [&::-webkit-details-marker]:hidden text-sm font-semibold text-royal">
          {t.players.length} players{' '}
          <ChevronDown size={18} className="transition-transform group-open:rotate-180" />
        </summary>
        <ul className="divide-y divide-rule text-sm">
          {t.players.map(p => (
            <li key={p.id} className="flex items-center gap-3 py-2">
              <span className="w-8 shrink-0 font-bold text-navy tabular-nums">
                {p.jersey_number ?? '–'}
              </span>
              <span className="flex-1 min-w-0 break-words font-medium">{p.player_name}</span>
              <span className="text-muted">{p.position}</span>
            </li>
          ))}
        </ul>
      </details>
      {approved && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 border-t border-rule pt-1 -mb-2">
          {t.withdrawn_at ? (
            <>
              <p className="text-sm text-muted">
                Withdrew {formatDateTime(t.withdrawn_at)}. After undoing this, reopen their forfeits
                in Bracket, latest match first.
              </p>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onWithdrawn(t, false)}
                className="dh-link min-h-[44px] text-sm"
              >
                <Undo2 size={16} /> Undo withdrawal
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onWithdrawn(t, true)}
              className="dh-link min-h-[44px] text-sm !text-[#B52D2A]"
            >
              <Flag size={16} /> Withdraw team
            </button>
          )}
        </div>
      )}
    </li>
  )
}
