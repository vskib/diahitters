import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Calendar, MapPin, Trophy } from '../components/icons.js'
import { useMatches } from '../lib/useMatches.js'
import { useTournaments } from '../lib/useTournaments.js'
import { divisionLabel, formatWhen, hasTeams } from '../utils/format.js'
import BracketView from '../components/BracketView.jsx'
import { SkeletonBracket } from '../components/Skeleton.jsx'
import SampleLink from '../components/SampleLink.jsx'
import ShareButton from '../components/ShareButton.jsx'
import TournamentRules from '../components/TournamentRules.jsx'
import { EmptyState, ErrorNote, Segmented } from '../components/ui.jsx'

export default function BracketsPage() {
  const [params, setParams] = useSearchParams()
  const [picked, setPicked] = useState(params.get('division') || '')
  const { tournaments: all, loading: loadingTournaments, error: tournamentError } = useTournaments()
  const tournaments = all.filter(hasTeams)

  const tournament =
    tournaments.find(t => t.id === params.get('tournament')) ||
    tournaments.find(t => t.status === 'ONGOING') ||
    tournaments[0]
  const { matches, loading, error } = useMatches(tournament?.id)
  const division = tournament?.divisions.includes(picked) ? picked : tournament?.divisions[0]
  const busy = loadingTournaments || (Boolean(tournament) && loading)
  const shown = matches.filter(m => m.division === division)

  return (
    <div className="dh-page pt-[22px] pb-8 sm:pt-10 sm:pb-12">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-[13px] mb-4 sm:mb-7">
        <h1 className="dh-h1">Live brackets</h1>
        <span className="sm:hidden text-xs font-medium text-muted">All times in PHT</span>
        {tournament && (
          <div className="order-last sm:order-none w-full sm:w-auto">
            <Segmented
              label="Division"
              value={division}
              onChange={setPicked}
              options={tournament.divisions.map(d => ({ value: d, label: divisionLabel(d) }))}
            />
          </div>
        )}
        {tournament && (
          <div className="w-full flex flex-wrap items-center gap-x-2.5 gap-y-1.5 sm:gap-x-[19px] text-[13px] leading-[19px] sm:text-sm sm:leading-[22px] font-medium text-muted">
            <label className="flex items-center gap-1.5 sm:gap-2 max-w-full font-semibold text-ink sm:text-[15px]">
              <Trophy className={ICON} />
              <span className="sr-only">Tournament</span>
              {tournaments.length > 1 ? (
                <select
                  value={tournament.id}
                  onChange={e => setParams({ tournament: e.target.value })}
                  className="dh-input min-w-0 !w-auto max-w-[260px] !min-h-[44px] !text-[15px] !font-semibold truncate"
                >
                  {tournaments.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              ) : (
                tournament.name
              )}
            </label>
            <span aria-hidden="true" className={DIVIDER} />
            <span className="flex items-center gap-1.5 sm:gap-2">
              <Calendar className={ICON} /> {formatWhen(tournament)}
            </span>
            <span aria-hidden="true" className={`${DIVIDER} hidden sm:block`} />
            <span className="flex items-center gap-1.5 sm:gap-2">
              <MapPin className={ICON} /> {tournament.venue || 'Venue to be announced'}
            </span>
            <span className="hidden sm:inline ml-auto text-[13px]">All times in PHT</span>
            <ShareButton
              title={tournament.name}
              text={`${tournament.name}: ${divisionLabel(division)} live bracket`}
              path={`/brackets?tournament=${tournament.id}&division=${division}`}
            >
              Share bracket
            </ShareButton>
          </div>
        )}
      </div>

      {tournament && <TournamentRules tournament={tournament} className="mb-5 sm:mb-7" />}
      <ErrorNote>{tournamentError || error}</ErrorNote>
      {tournament && shown.length > 0 && (
        <BracketView key={tournament.id + division} matches={shown} tournament={tournament} />
      )}
      {!tournamentError && !error && busy && <SkeletonBracket />}
      {!tournamentError && !error && !busy && !shown.length && (
        <EmptyState>
          {tournament ? (
            `The ${divisionLabel(division)} bracket hasn't been drawn yet.`
          ) : (
            <>
              No tournaments yet. <SampleLink />
            </>
          )}
        </EmptyState>
      )}
    </div>
  )
}

const ICON = 'w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0 text-royal'
const DIVIDER = 'w-px h-[13px] sm:h-4 bg-[#C6D1E2]'
