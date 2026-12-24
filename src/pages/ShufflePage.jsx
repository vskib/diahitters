import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Calendar,
  Columns3,
  Lock,
  MapPin,
  Shuffle,
  Trophy,
  UserCheck
} from '../components/icons.js'
import { useShuffle } from '../lib/useShuffle.js'
import { useTournaments } from '../lib/useTournaments.js'
import { formatWhen, openShuffle, peso } from '../utils/format.js'
import TournamentRules from '../components/TournamentRules.jsx'
import { CheckIn, Leaderboard, PlayerPool, Teams } from '../components/ShuffleParts.jsx'
import { SkeletonCards } from '../components/Skeleton.jsx'
import { EmptyState, ErrorNote, PageTitle, Tabs } from '../components/ui.jsx'

const TABS = [
  { value: 'checkin', label: 'Player check-in', icon: UserCheck },
  { value: 'teams', label: 'Teams', icon: Shuffle },
  { value: 'leaderboard', label: 'Individual leaderboard', icon: Trophy }
]
const LOCATION = import.meta.env.VITE_SHUFFLE_LOCATION

export default function ShufflePage({ isAdmin }) {
  const [tab, setTab] = useState('checkin')
  const { players, draw, loading, loadingPlayers, error, run } = useShuffle()
  const { tournaments, loading: loadingEvents, error: eventError } = useTournaments()
  const event = openShuffle(tournaments)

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

      {tab === 'checkin' && (
        <div className="space-y-4 sm:space-y-5">
          {loadingEvents ? (
            <SkeletonCards count={1} className="" />
          ) : event ? (
            <>
              <EventDetails event={event} />
              <CheckIn run={run} />
            </>
          ) : (
            <div className="dh-card flex flex-col items-center gap-2 px-5 py-10 text-center">
              <Lock size={26} className="text-royal" />
              <h2 className="text-lg font-bold">Check-in is closed</h2>
              <p className="max-w-md text-sm leading-[22px] text-muted">
                There's no open shuffle game right now. You can check in here as soon as the
                organizers open one.
              </p>
            </div>
          )}
          <PlayerPool
            players={players}
            present={players.filter(p => p.checked_in).length}
            run={run}
            loading={loadingPlayers}
          />
        </div>
      )}
      {tab === 'teams' &&
        (loading || loadingPlayers ? (
          <SkeletonCards />
        ) : draw ? (
          <Teams {...{ draw, players, run }} onLeaderboard={() => setTab('leaderboard')} />
        ) : (
          <EmptyState>
            The organizers haven't drawn the teams yet. They appear here as soon as they do.
          </EmptyState>
        ))}
      {tab === 'leaderboard' && (
        <Leaderboard players={players} run={run} loading={loadingPlayers} />
      )}
    </div>
  )
}

function EventDetails({ event }) {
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
      </section>
      <TournamentRules tournament={event} />
    </>
  )
}
