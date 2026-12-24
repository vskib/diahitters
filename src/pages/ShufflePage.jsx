import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Calendar,
  Columns3,
  MapPin,
  Shuffle,
  Trophy,
  UserCheck
} from '../components/icons.js'
import { useShuffle } from '../lib/useShuffle.js'
import { useTournaments } from '../lib/useTournaments.js'
import { currentShuffle, formatWhen, hasTeams, isAccepting, peso } from '../utils/format.js'
import TournamentRules from '../components/TournamentRules.jsx'
import { Leaderboard, PlayerPool, Teams } from '../components/ShuffleParts.jsx'
import { SkeletonCards } from '../components/Skeleton.jsx'
import { EmptyState, ErrorNote, PageTitle, Tabs } from '../components/ui.jsx'

const TABS = [
  { value: 'players', label: 'Players', icon: UserCheck },
  { value: 'teams', label: 'Teams', icon: Shuffle },
  { value: 'leaderboard', label: 'Individual leaderboard', icon: Trophy }
]
const LOCATION = import.meta.env.VITE_SHUFFLE_LOCATION

export default function ShufflePage({ isAdmin }) {
  const [picked, setTab] = useState(null)
  const { tournaments, loading: loadingEvents, error: eventError } = useTournaments()
  const [params] = useSearchParams()
  const event =
    tournaments.find(t => !hasTeams(t) && t.id === params.get('tournament')) ||
    currentShuffle(tournaments)
  const { players, draw, loading, loadingPlayers, error, run } = useShuffle(event)
  const tab = picked || (draw ? 'teams' : 'players')

  return (
    <div className="dh-page pt-5 pb-8 sm:pt-10 sm:pb-14">
      <PageTitle
        aside={
          (LOCATION || isAdmin) && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {LOCATION && (
                <p className="flex items-center gap-[7px] text-sm leading-5 sm:text-[15px] font-semibold">
                  <Columns3 size={20} className="text-royal" /> {LOCATION}
                </p>
              )}
              {isAdmin && (
                <Link to="/admin?tab=shuffle" className="dh-btn-outline dh-btn-sm">
                  Run the game <ArrowRight size={18} />
                </Link>
              )}
            </div>
          )
        }
      >
        Shuffle game
      </PageTitle>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {(error || eventError) && (
        <div className="mb-5">
          <ErrorNote>{error || eventError}</ErrorNote>
        </div>
      )}

      {tab === 'players' && (
        <div className="space-y-4 sm:space-y-5">
          {loadingEvents ? (
            <SkeletonCards count={1} className="" />
          ) : event ? (
            <EventDetails event={event} />
          ) : (
            <EmptyState>
              No shuffle game yet. You can register here as soon as the organizers open one.
            </EmptyState>
          )}
          <PlayerPool
            players={players}
            present={players.filter(p => p.checked_in).length}
            run={run}
            loading={loadingPlayers || loadingEvents}
          />
        </div>
      )}
      {tab === 'teams' &&
        (loading || loadingPlayers || loadingEvents ? (
          <SkeletonCards />
        ) : draw ? (
          <Teams {...{ draw, players, run }} onLeaderboard={() => setTab('leaderboard')} />
        ) : (
          <EmptyState>
            The organizers haven't drawn the teams yet. They appear here as soon as they do.
          </EmptyState>
        ))}
      {tab === 'leaderboard' && (
        <Leaderboard players={players} run={run} loading={loadingPlayers || loadingEvents} />
      )}
    </div>
  )
}

function EventDetails({ event }) {
  const open = isAccepting(event)
  return (
    <>
      <section className="dh-card px-4 py-[18px] sm:p-6">
        <h2 className="text-xl font-bold break-words">{event.name}</h2>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm leading-[22px] font-medium text-muted">
          <span className="flex items-center gap-2">
            <Calendar size={18} className="shrink-0 text-royal" /> {formatWhen(event)}
          </span>
          <span className="flex items-center gap-2">
            <MapPin size={18} className="shrink-0 text-royal" />{' '}
            {event.venue || 'Venue to be announced'}
          </span>
          <span>
            {Number(event.registration_fee)
              ? `${peso(event.registration_fee)} per player`
              : 'Free to join'}
          </span>
        </div>
        {open ? (
          <Link
            to={`/register?tournament=${event.id}`}
            className="dh-btn-primary mt-4 w-full sm:w-auto"
          >
            Register to play <ArrowRight size={18} />
          </Link>
        ) : (
          <p className="mt-3 text-sm font-semibold">Registration is closed.</p>
        )}
      </section>
      <TournamentRules tournament={event} />
    </>
  )
}
