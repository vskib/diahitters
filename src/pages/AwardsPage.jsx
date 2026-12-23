import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Award } from '../components/icons.js'
import { publicClient } from '../lib/supabaseClient.js'
import { useAwards } from '../lib/useAwards.js'
import { useMatches } from '../lib/useMatches.js'
import { useTournaments } from '../lib/useTournaments.js'
import { divisionLabel, formatDates, hasTeams } from '../utils/format.js'
import { podium } from '../utils/podium.js'
import { championCard } from '../utils/resultCard.js'
import ResultCardButton from '../components/ResultCardButton.jsx'
import Podium from '../components/Podium.jsx'
import StatLeaders from '../components/StatLeaders.jsx'
import { SkeletonCards } from '../components/Skeleton.jsx'
import { EmptyState, ErrorNote, PageTitle } from '../components/ui.jsx'

export default function AwardsPage () {
  const [params, setParams] = useSearchParams()
  const { tournaments: all, loading: loadingTournaments, error: tournamentError } = useTournaments()
  const tournaments = all.filter(hasTeams)
  const tournament = tournaments.find(t => t.id === params.get('tournament')) ||
    tournaments.find(t => t.status === 'COMPLETED') ||
    tournaments.find(t => t.status === 'ONGOING') || tournaments[0]
  const { matches, loading: loadingMatches, error: matchError } = useMatches(tournament?.id)
  const { awards, loading: loadingAwards, error: awardError } = useAwards(tournament?.id)

  const [leaders, setLeaders] = useState([]) // empty until 19_player_stats.sql has been run
  const tournamentId = tournament?.id
  useEffect(() => {
    let current = true
    setLeaders([])
    if (tournamentId) publicClient.rpc('stat_leaders', { p_tournament: tournamentId }).then(({ data }) => { if (current) setLeaders(data || []) })
    return () => { current = false }
  }, [tournamentId])

  const error = tournamentError || matchError || awardError
  const loading = loadingTournaments || (Boolean(tournament) && (loadingMatches || loadingAwards))
  const divisions = (tournament?.divisions || []).map(division => ({
    division,
    places: podium(matches.filter(m => m.division === division)),
    awards: awards.filter(a => a.division === division),
    leaders: leaders.filter(l => l.division === division)
  })).filter(d => d.places || d.awards.length || d.leaders.length)

  return (
    <div className="dh-page pt-[22px] pb-10 sm:pt-10 sm:pb-14">
      <PageTitle aside={tournaments.length > 1 && (
        <select aria-label="Tournament" className="dh-input !w-full sm:!w-auto max-w-full" value={tournament.id}
          onChange={e => setParams({ tournament: e.target.value })}>
          {tournaments.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      )}>
        Awards
      </PageTitle>
      {tournament && <p className="mb-6 sm:mb-8 text-sm sm:text-[15px] font-medium text-muted"><b className="font-semibold text-ink">{tournament.name}</b> · {formatDates(tournament)}</p>}
      <ErrorNote>{error}</ErrorNote>

      <div className="space-y-10">
        {divisions.map(d => (
          <section key={d.division} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-x-6">
              <h2 className="dh-heading text-[26px] sm:text-[34px]">{divisionLabel(d.division)} division</h2>
              {d.places?.[0]?.place === 1 && <ResultCardButton card={championCard(d.places[0].teams[0].name, d.division, tournament)}>Share champion</ResultCardButton>}
            </div>
            {d.places && <Podium places={d.places} />}
            {d.awards.length > 0 && (
              <ul aria-label="Individual awards" className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
                {d.awards.map(a => (
                  <li key={a.id} className="dh-card flex items-center gap-4 px-4 py-4 sm:px-5">
                    <span className="grid place-items-center w-11 h-11 shrink-0 rounded-full bg-mist text-royal"><Award size={23} /></span>
                    <div className="min-w-0">
                      <p className="text-[13px] leading-5 font-semibold text-royal break-words">{a.title}</p>
                      <p className="text-[17px] leading-6 font-bold break-words">{a.player_name}</p>
                      {a.team_name && <p className="text-sm text-muted break-words">{a.team_name}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {d.leaders.length > 0 && <StatLeaders leaders={d.leaders} />}
          </section>
        ))}
      </div>
      {!error && loading && <SkeletonCards />}
      {!error && !loading && !divisions.length && (
        <EmptyState>
          {tournament ? 'No awards yet. Champions appear here as soon as a final is finished.' : 'No tournaments yet.'}
        </EmptyState>
      )}
      <Link to="/history" className="dh-link min-h-[44px] mt-6">Team history <ArrowRight size={18} /></Link>
    </div>
  )
}
