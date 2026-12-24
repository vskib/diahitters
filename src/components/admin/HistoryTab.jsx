import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Link2, Unlink } from '../icons.js'
import { plainError } from '../../lib/errors.js'
import { pop } from '../../lib/pop.js'
import {
  isMissingFunction,
  isMissingTable,
  readAll,
  setupStep,
  supabase
} from '../../lib/supabaseClient.js'
import { divisionLabel } from '../../utils/format.js'
import { groupTeams, suggestLinks, teamEvents } from '../../utils/history.js'
import { SkeletonRows } from '../Skeleton.jsx'
import { EmptyState, ErrorNote } from '../ui.jsx'

export default function HistoryTab({ tournaments, loading: loadingTournaments }) {
  const [state, setState] = useState({ teams: [], dismissed: [], loading: true, error: '' })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    const [teams, dismissed] = await Promise.all([
      readAll(() =>
        supabase.from('teams').select('*').eq('payment_status', 'APPROVED').order('id')
      ),
      readAll(() =>
        supabase.from('team_link_dismissals').select('*').order('team_a').order('team_b')
      )
    ])
    const problem = teams.error || dismissed.error
    setState({
      teams: teams.data || [],
      dismissed: dismissed.data || [],
      loading: false,
      error: isMissingTable(dismissed.error)
        ? setupStep('18_team_history.sql')
        : plainError(problem)
    })
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const suggestions = useMemo(() => suggestLinks(state.teams, state.dismissed), [state])
  const linked = useMemo(
    () =>
      [...groupTeams(state.teams).entries()]
        .filter(([, group]) => group.length > 1)
        .map(([key, group]) => ({ key, events: teamEvents(group, tournaments) })),
    [state.teams, tournaments]
  )

  const run = async (request, done) => {
    setSaving(true)
    const { error } = await request
    if (!error && done) pop(...done)
    await load()
    setSaving(false)
    setError(
      error ? (isMissingFunction(error) ? setupStep('18_team_history.sql') : plainError(error)) : ''
    )
  }

  if (loadingTournaments || state.loading) return <SkeletonRows />
  if (state.error) return <ErrorNote>{state.error}</ErrorNote>
  const event = t => tournaments.find(x => x.id === t.tournament_id)?.name || 'Tournament'

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <p className="text-sm leading-[22px] text-muted">
          Linking joins a team's results from different tournaments on its public page.
        </p>
        <Link to="/history" className="dh-link min-h-[44px] text-sm">
          View public page
        </Link>
      </div>
      <ErrorNote>{error}</ErrorNote>
      <section>
        <h2 className="dh-h2 mb-3">Is this the same team?</h2>
        {suggestions.length ? (
          <ul className="grid lg:grid-cols-2 gap-4">
            {suggestions.slice(0, 50).map(({ a, b, samePhone, sameName }) => (
              <li key={a.id + b.id} className="dh-card min-w-0 p-4 sm:p-6 space-y-4">
                <div className="grid sm:grid-cols-2 gap-3">
                  {[a, b].map(t => (
                    <div key={t.id} className="min-w-0 rounded-[9px] bg-paper px-3.5 py-3">
                      <p className="font-bold break-words">{t.team_name}</p>
                      <p className="text-sm text-muted break-words">{event(t)}</p>
                      <p className="text-sm text-muted break-words">Captain: {t.captain_name}</p>
                    </div>
                  ))}
                </div>
                <p className="text-sm">
                  {divisionLabel(a.division)} ·{' '}
                  {samePhone && sameName
                    ? "Same name and captain's number"
                    : samePhone
                      ? "Same captain's number"
                      : 'Same name'}
                </p>
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      run(
                        supabase
                          .from('team_link_dismissals')
                          .insert({ team_a: a.id, team_b: b.id }),
                        ['check', 'Kept as different teams']
                      )
                    }
                    className="dh-btn-outline dh-btn-sm flex-1"
                  >
                    Different teams
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      run(supabase.rpc('link_teams', { p_a: a.id, p_b: b.id }), [
                        'check',
                        'Teams linked',
                        b.team_name
                      ])
                    }
                    className="dh-btn-primary dh-btn-sm flex-1"
                  >
                    <Link2 size={17} /> Link them
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState>
            No matches to check. Suggestions appear when a captain's number or team name comes back
            in another tournament.
          </EmptyState>
        )}
      </section>
      {linked.length > 0 && (
        <section>
          <h2 className="dh-h2 mb-3">Linked teams</h2>
          <ul className="grid lg:grid-cols-2 gap-4 items-start">
            {linked.map(({ key, events }) => (
              <li key={key} className="dh-card min-w-0">
                <Link
                  to={`/history?team=${key}`}
                  className="dh-link px-4 sm:px-6 py-3 min-h-[44px] break-words"
                >
                  {events[0].team.team_name}
                </Link>
                <ul>
                  {events.map(({ team }) => (
                    <li
                      key={team.id}
                      className="flex items-center gap-3 pl-4 pr-2 sm:pl-6 sm:pr-4 py-2 border-t border-rule"
                    >
                      <p className="flex-1 min-w-0 text-sm break-words">
                        <b className="font-semibold">{team.team_name}</b> · {event(team)}
                      </p>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() =>
                          run(supabase.rpc('unlink_team', { p_team: team.id }), [
                            'undo',
                            'Team unlinked',
                            team.team_name
                          ])
                        }
                        aria-label={`Unlink ${team.team_name} in ${event(team)}`}
                        title="Unlink"
                        className="dh-icon-btn"
                      >
                        <Unlink size={18} />
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
