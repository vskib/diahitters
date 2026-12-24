import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Search, Trophy } from '../components/icons.js'
import { plainError } from '../lib/errors.js'
import { MATCH_SELECT, publicClient, readAll } from '../lib/supabaseClient.js'
import { useTournaments } from '../lib/useTournaments.js'
import { matchCode } from '../utils/bracket.js'
import { divisionLabel, formatDates } from '../utils/format.js'
import { groupTeams, historyKey, teamEvents, teamRecord } from '../utils/history.js'
import { mainScore, scoreText } from '../utils/scoring.js'
import { SkeletonRows } from '../components/Skeleton.jsx'
import { EmptyState, ErrorNote, IconInput, PageTitle } from '../components/ui.jsx'

export default function HistoryPage() {
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [state, setState] = useState({ teams: [], loading: true, error: '', missing: false })
  const { tournaments, loading: loadingTournaments, error: tournamentError } = useTournaments()

  useEffect(() => {
    let current = true
    readAll(() =>
      publicClient
        .from('teams')
        .select('id, tournament_id, team_name, division, history_id')
        .eq('payment_status', 'APPROVED')
        .order('id')
    ).then(({ data, error }) => {
      // 42703 and 42501: 18_team_history.sql hasn't been run yet.
      const missing = ['42703', '42501'].includes(error?.code)
      if (current)
        setState({
          teams: data || [],
          loading: false,
          missing,
          error: missing ? '' : plainError(error)
        })
    })
    return () => {
      current = false
    }
  }, [])

  const groups = useMemo(() => groupTeams(state.teams), [state.teams])
  const wanted = params.get('team')
  // A link made before the team was joined to its other registrations still works.
  const key = groups.has(wanted)
    ? wanted
    : state.teams.filter(t => t.id === wanted).map(historyKey)[0]
  const query = search.trim().toLowerCase()
  const list = useMemo(
    () =>
      [...groups.entries()]
        .map(([key, group]) => ({ key, group, events: teamEvents(group, tournaments) }))
        .filter(({ group }) => group.some(t => t.team_name.toLowerCase().includes(query)))
        .sort((a, b) => a.events[0].team.team_name.localeCompare(b.events[0].team.team_name)),
    [groups, tournaments, query]
  )

  const loading = state.loading || loadingTournaments
  return (
    <div className="dh-page pt-[22px] pb-10 sm:pt-10 sm:pb-14">
      <ErrorNote>{state.error || tournamentError}</ErrorNote>
      {loading ? (
        <SkeletonRows />
      ) : key ? (
        <TeamRecord
          key={key}
          group={groups.get(key)}
          teams={state.teams}
          tournaments={tournaments}
          onBack={() => setParams({})}
        />
      ) : (
        <>
          <PageTitle>Team history</PageTitle>
          {state.missing ? (
            <EmptyState>Team history isn't available yet.</EmptyState>
          ) : (
            !state.error && (
              <div className="space-y-4">
                <label className="block sm:max-w-md">
                  <span className="dh-label">Find a team</span>
                  <IconInput
                    icon={Search}
                    type="search"
                    autoComplete="off"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                  />
                </label>
                {list.length ? (
                  <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
                    {list.slice(0, 60).map(({ key, events }) => (
                      <li key={key}>
                        <Link
                          to={`/history?team=${key}`}
                          className="dh-card flex items-center gap-3 px-4 py-3.5 sm:px-5 hover:border-royal"
                        >
                          <span className="flex-1 min-w-0">
                            <span className="block font-bold break-words">
                              {events[0].team.team_name}
                            </span>
                            <span className="block text-sm text-muted">
                              {divisionLabel(events[0].team.division)} · {events.length}{' '}
                              {events.length === 1 ? 'tournament' : 'tournaments'}
                            </span>
                          </span>
                          <ArrowRight size={18} className="shrink-0 text-royal" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState>
                    {query ? `No team matches "${search.trim()}".` : 'No teams yet.'}
                  </EmptyState>
                )}
                {list.length > 60 && (
                  <p className="text-sm text-muted">
                    Showing 60 of {list.length} teams. Type a name to find another one.
                  </p>
                )}
              </div>
            )
          )}
        </>
      )}
    </div>
  )
}

function TeamRecord({ group, teams, tournaments, onBack }) {
  const [state, setState] = useState({ matches: [], loading: true, error: '' })
  const ids = group.map(t => t.id).join()

  useEffect(() => {
    let current = true
    readAll(() =>
      publicClient
        .from('matches')
        .select(MATCH_SELECT)
        .eq('status', 'FINISHED')
        .or(`team_a_id.in.(${ids}),team_b_id.in.(${ids})`)
        .order('id')
    ).then(({ data, error }) => {
      if (current) setState({ matches: data || [], loading: false, error: plainError(error) })
    })
    return () => {
      current = false
    }
  }, [ids])

  const r = teamRecord(group, state.matches, teams, tournaments)
  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <button type="button" onClick={onBack} className="dh-link min-h-[44px]">
          <ArrowLeft size={18} /> All teams
        </button>
        <h1 className="dh-h1 break-words">{r.name}</h1>
        <p className="text-sm font-medium text-muted">{divisionLabel(r.events[0].team.division)}</p>
      </div>
      <ErrorNote>{state.error}</ErrorNote>
      {state.loading ? (
        <SkeletonRows />
      ) : (
        !state.error && (
          <>
            <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {[
                ['Championships', r.titles],
                ['Runner-up', r.runnerUp],
                ['Matches won', r.wins],
                ['Matches lost', r.losses]
              ].map(([label, value]) => (
                <div key={label} className="dh-card px-4 py-3.5 sm:px-6">
                  <dt className="text-[13px] leading-5 font-medium text-muted">{label}</dt>
                  <dd className="text-[27px] leading-9 font-bold text-navy tabular-nums">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="grid lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-6 items-start">
              <section className="space-y-4 min-w-0">
                <h2 className="dh-h2">Results</h2>
                {r.events.map(({ team, tournament, played, title }) => (
                  <article key={team.id} className="dh-card min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 sm:px-6 py-3.5">
                      <div className="min-w-0">
                        <h3 className="font-bold break-words">
                          {tournament?.name || 'Tournament'}
                        </h3>
                        <p className="text-sm text-muted break-words">
                          {tournament && formatDates(tournament)}
                          {team.team_name !== r.name && ` · as ${team.team_name}`}
                        </p>
                      </div>
                      {title && (
                        <span
                          className={`dh-badge ${title === 'Champion' ? 'bg-gold text-ink' : 'bg-[#DCE5F0] text-ink'}`}
                        >
                          <Trophy size={14} /> {title}
                        </span>
                      )}
                    </div>
                    {played.length ? (
                      <ul>
                        {played.map(m => (
                          <Played key={m.id} match={m} teamId={team.id} />
                        ))}
                      </ul>
                    ) : (
                      <p className="px-4 sm:px-6 py-3.5 border-t border-rule text-sm text-muted">
                        No finished matches.
                      </p>
                    )}
                  </article>
                ))}
              </section>
              {r.opponents.length > 0 && (
                <section className="min-w-0">
                  <h2 className="dh-h2 mb-4">Head-to-head</h2>
                  <div className="dh-card overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-thead">
                        <tr>
                          <th className="dh-th">Opponent</th>
                          <th className="dh-th">Won</th>
                          <th className="dh-th">Lost</th>
                        </tr>
                      </thead>
                      <tbody>
                        {r.opponents.map(o => (
                          <tr key={o.key} className="border-t border-rule">
                            <td className="dh-td">
                              <Link to={`/history?team=${o.key}`} className="dh-link break-words">
                                {o.name}
                              </Link>
                            </td>
                            <td className="dh-td tabular-nums">{o.wins}</td>
                            <td className="dh-td tabular-nums">{o.losses}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </div>
          </>
        )
      )}
    </div>
  )
}

function Played({ match: m, teamId }) {
  const isA = m.team_a_id === teamId
  const won = m.winner_id === teamId
  const [a, b] = mainScore(m)
  return (
    <li className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-t border-rule">
      <div className="min-w-0">
        <p className="font-semibold break-words">
          {won ? 'Won' : 'Lost'} {m.by_forfeit && 'by forfeit '}against{' '}
          {(isA ? m.team_b : m.team_a)?.team_name || 'another team'}
        </p>
        <p className="text-sm text-muted">{matchCode(m)}</p>
      </div>
      <span
        className={`shrink-0 rounded-[7px] px-2.5 py-1 font-bold tabular-nums ${won ? 'bg-royal text-white' : 'bg-[#EAF0F8] text-navy'}`}
      >
        {a === '–' ? scoreText(m) : isA ? `${a}–${b}` : `${b}–${a}`}
      </span>
    </li>
  )
}
