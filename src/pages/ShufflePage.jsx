import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Columns3, Shuffle, Trophy, UserCheck } from 'lucide-react'
import { useShuffle } from '../lib/useShuffle.js'
import { CheckIn, Leaderboard, PlayerPool, Teams } from '../components/ShuffleParts.jsx'
import { SkeletonCards } from '../components/Skeleton.jsx'
import { EmptyState, ErrorNote, PageTitle, Tabs } from '../components/ui.jsx'

const TABS = [
  { value: 'checkin', label: 'Player check-in', icon: UserCheck },
  { value: 'teams', label: 'Teams', icon: Shuffle },
  { value: 'leaderboard', label: 'Individual leaderboard', icon: Trophy }
]
const LOCATION = import.meta.env.VITE_SHUFFLE_LOCATION

/** What players see: check in, then watch the teams and leaderboard. Admins run the game in the dashboard. */
export default function ShufflePage ({ isAdmin }) {
  const [tab, setTab] = useState('checkin')
  const { players, draw, loading, loadingPlayers, error, run } = useShuffle()

  return (
    <div className="dh-page pt-5 pb-8 sm:pt-10 sm:pb-14">
      <PageTitle aside={(LOCATION || isAdmin) && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {LOCATION && <p className="flex items-center gap-[7px] text-sm leading-5 sm:text-[15px] font-semibold"><Columns3 size={20} className="text-royal" /> {LOCATION}</p>}
          {isAdmin && <Link to="/admin?tab=shuffle" className="dh-btn-outline dh-btn-sm">Run the game <ArrowRight size={18} /></Link>}
        </div>
      )}>
        Shuffle game
      </PageTitle>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {error && <div className="mb-5"><ErrorNote>{error}</ErrorNote></div>}

      {tab === 'checkin' && (
        <div className="space-y-4 sm:space-y-5">
          <CheckIn run={run} />
          <PlayerPool players={players} present={players.filter(p => p.checked_in).length} run={run} loading={loadingPlayers} />
        </div>
      )}
      {tab === 'teams' && (loading || loadingPlayers ? <SkeletonCards /> : draw
        ? <Teams {...{ draw, players, run }} onLeaderboard={() => setTab('leaderboard')} />
        : <EmptyState>The organizers haven't drawn the teams yet. They appear here as soon as they do.</EmptyState>
      )}
      {tab === 'leaderboard' && <Leaderboard players={players} run={run} loading={loadingPlayers} />}
    </div>
  )
}
