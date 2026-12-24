import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, Trash2 } from '../icons.js'
import { plainError } from '../../lib/errors.js'
import { pop } from '../../lib/pop.js'
import { supabase } from '../../lib/supabaseClient.js'
import { useAwards } from '../../lib/useAwards.js'
import { useSaved } from '../../lib/useLater.js'
import { useMatches } from '../../lib/useMatches.js'
import { divisionLabel } from '../../utils/format.js'
import { podium } from '../../utils/podium.js'
import { ExitList, SaveIcon } from '../Motion.jsx'
import Podium from '../Podium.jsx'
import { SkeletonCards, SkeletonRows } from '../Skeleton.jsx'
import { EmptyState, ErrorNote, Segmented } from '../ui.jsx'

const TITLES = [
  'Most Valuable Player',
  'Finals MVP',
  'Best Setter',
  'Best Outside Hitter',
  'Best Middle Blocker',
  'Best Opposite Hitter',
  'Best Libero',
  'Best Server',
  'Sportsmanship Award'
]
const OTHER = 'other'

export default function AwardsTab({ tournaments, loading }) {
  const [tournamentId, setTournamentId] = useState('')
  const [pickedDivision, setPickedDivision] = useState('')
  const [error, setError] = useState('')

  const tournament =
    tournaments.find(t => t.id === tournamentId) ||
    tournaments.find(t => t.status === 'ONGOING') ||
    tournaments[0]
  const {
    matches,
    loading: loadingMatches,
    error: matchError
  } = useMatches(tournament?.id, supabase)
  const { awards, error: awardError, missing, reload } = useAwards(tournament?.id)

  if (loading) return <SkeletonRows />
  if (!tournament) return <EmptyState>Create a tournament first.</EmptyState>

  const division = tournament.divisions.includes(pickedDivision)
    ? pickedDivision
    : tournament.divisions[0]
  const places = podium(matches.filter(m => m.division === division))
  const given = awards.filter(a => a.division === division)

  const remove = async a => {
    if (!window.confirm(`Remove ${a.title} from ${a.player_name}?`)) return
    const { error } = await supabase.from('awards').delete().eq('id', a.id)
    if (!error) pop('trash', 'Award removed', a.title)
    setError(plainError(error))
    reload()
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          aria-label="Tournament"
          className="dh-input !w-full sm:!w-auto max-w-full !font-semibold"
          value={tournament.id}
          onChange={e => setTournamentId(e.target.value)}
        >
          {tournaments.map(t => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <Segmented
          label="Division"
          value={division}
          onChange={setPickedDivision}
          options={tournament.divisions.map(d => ({ value: d, label: divisionLabel(d) }))}
        />
      </div>
      <ErrorNote>{error || matchError || awardError}</ErrorNote>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-x-4 mb-3">
          <h2 className="dh-h2">Team awards</h2>
          <Link to={`/awards?tournament=${tournament.id}`} className="dh-link min-h-[44px] text-sm">
            View public page
          </Link>
        </div>
        {loadingMatches && !matchError ? (
          <SkeletonCards />
        ) : places ? (
          <Podium places={places} />
        ) : (
          <EmptyState>
            The champion, runner-up and third place fill in on their own once this division's final
            is finished.
          </EmptyState>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="dh-h2">Individual awards</h2>
        {missing ? (
          <EmptyState>
            One setup step is left: open supabase-updates/1_awards.sql, paste it into the Supabase
            SQL Editor and run it. Then reload this page.
          </EmptyState>
        ) : (
          <>
            <MvpSuggestion
              key={'mvp' + tournament.id + division}
              tournamentId={tournament.id}
              division={division}
            />
            <AwardForm
              key={tournament.id + division}
              {...{ tournament, division, given }}
              onSaved={reload}
            />
            <ExitList key={'given' + tournament.id + division} items={given}>
              {a => (
                <div className="flex items-center gap-3 pl-4 pr-2 sm:pl-6 sm:pr-4 py-3">
                  <Award size={21} className="shrink-0 text-royal" />
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] leading-5 font-semibold text-royal break-words">
                      {a.title}
                    </p>
                    <p className="font-semibold break-words">
                      {a.player_name}
                      {a.team_name && (
                        <span className="font-medium text-muted"> · {a.team_name}</span>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(a)}
                    aria-label={`Remove ${a.title}`}
                    className="dh-icon-btn hover:!text-red-700"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              )}
            </ExitList>
          </>
        )}
      </section>
    </div>
  )
}

function MvpSuggestion({ tournamentId, division }) {
  const [top, setTop] = useState([])
  useEffect(() => {
    let current = true
    supabase
      .rpc('mvp_suggestion', { p_tournament: tournamentId, p_division: division })
      .then(({ data }) => {
        if (current) setTop(data || [])
      })
    return () => {
      current = false
    }
  }, [tournamentId, division])
  if (!top.length) return null
  return (
    <p className="rounded-[9px] bg-mist px-3.5 py-3 text-sm leading-[21px]">
      <b>MVP suggestion:</b>{' '}
      {top
        .slice(0, 3)
        .map(p => `${p.player_name} (${p.team_name})`)
        .join(', ')}
      {top.length > 3 && ` and ${top.length - 3} more`}, with {top[0].total} aces, kills and blocks
      in total{top.length > 1 && ' each'}.
    </p>
  )
}

function AwardForm({ tournament, division, given, onSaved }) {
  const [title, setTitle] = useState('')
  const [custom, setCustom] = useState('')
  const [teamId, setTeamId] = useState('')
  const [player, setPlayer] = useState('')
  const [teams, setTeams] = useState([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, showSaved] = useSaved()

  useEffect(() => {
    let current = true
    supabase
      .from('teams')
      .select('id, team_name, team_players(id, player_name)')
      .eq('tournament_id', tournament.id)
      .eq('division', division)
      .eq('payment_status', 'APPROVED')
      .order('team_name')
      .then(({ data, error }) => {
        if (!current) return
        if (error) setError(plainError(error))
        else setTeams(data)
      })
    return () => {
      current = false
    }
  }, [tournament.id, division])

  const team = teams.find(t => t.id === teamId)
  const free = TITLES.filter(t => !given.some(a => a.title === t))

  const submit = async e => {
    e.preventDefault()
    const name = (title === OTHER ? custom : title).trim()
    if (!name || !team || !player) return setError('Choose an award, a team and a player.')
    setError('')
    setSaving(true)
    const { error } = await supabase.from('awards').insert({
      tournament_id: tournament.id,
      division,
      title: name,
      player_name: player,
      team_id: team.id,
      team_name: team.team_name
    })
    setSaving(false)
    if (error)
      return setError(
        error.code === '23505'
          ? `${name} has already been given in this division. Remove it first to change the winner.`
          : plainError(error)
      )
    setTitle('')
    setCustom('')
    setTeamId('')
    setPlayer('')
    showSaved()
    pop('award', name, `${player} · ${team.team_name}`)
    onSaved()
  }

  return (
    <form onSubmit={submit} className="dh-card p-4 sm:p-6 space-y-4">
      <div className="grid md:grid-cols-3 gap-4">
        <label className="block">
          <span className="dh-label">Award</span>
          <select
            required
            className="dh-input"
            value={title}
            onChange={e => setTitle(e.target.value)}
          >
            <option value="">Choose an award</option>
            {free.map(t => (
              <option key={t}>{t}</option>
            ))}
            <option value={OTHER}>Other…</option>
          </select>
        </label>
        <label className="block">
          <span className="dh-label">Team</span>
          <select
            required
            className="dh-input"
            value={teamId}
            onChange={e => {
              setTeamId(e.target.value)
              setPlayer('')
            }}
          >
            <option value="">{teams.length ? 'Choose a team' : 'No approved teams yet'}</option>
            {teams.map(t => (
              <option key={t.id} value={t.id}>
                {t.team_name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="dh-label">Player</span>
          <select
            required
            disabled={!team}
            className="dh-input"
            value={player}
            onChange={e => setPlayer(e.target.value)}
          >
            <option value="">Choose a player</option>
            {(team?.team_players || []).map(p => (
              <option key={p.id} value={p.player_name}>
                {p.player_name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {title === OTHER && (
        <label className="block">
          <span className="dh-label">Award name</span>
          <input
            required
            maxLength={60}
            className="dh-input"
            value={custom}
            onChange={e => setCustom(e.target.value)}
          />
        </label>
      )}
      <ErrorNote>{error}</ErrorNote>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] leading-5 text-muted">
          The player's name and team appear on the public Awards page.
        </p>
        <button type="submit" disabled={saving} className="dh-btn-primary w-full sm:w-auto">
          <SaveIcon icon={Award} {...{ saving, saved }} /> Give award
        </button>
      </div>
    </form>
  )
}
