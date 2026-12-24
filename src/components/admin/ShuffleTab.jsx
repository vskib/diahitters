import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Shuffle } from '../icons.js'
import { useShuffle } from '../../lib/useShuffle.js'
import { openShuffle } from '../../utils/format.js'
import { generateTeams } from '../../utils/shuffleAlgorithm.js'
import { CheckIn, DrawSettings, Leaderboard, PlayerPool, Teams } from '../ShuffleParts.jsx'
import { SkeletonCards } from '../Skeleton.jsx'
import { EmptyState, ErrorNote, Segmented } from '../ui.jsx'

const VIEWS = [
  { value: 'players', label: 'Players' },
  { value: 'teams', label: 'Teams' },
  { value: 'leaderboard', label: 'Leaderboard' }
]

export default function ShuffleTab({ tournaments, loadingEvents }) {
  const [view, setView] = useState('players')
  const [size, setSize] = useState(6)
  const [mode, setMode] = useState('position')
  const { players, draw, loading, loadingPlayers, missing, error, setError, run, updateDraw } =
    useShuffle()
  const event = openShuffle(tournaments)
  const present = players.filter(p => p.checked_in).length

  const generate = () => {
    if (present < size * 2) {
      setView('players')
      return setError(
        `${size}v${size} needs at least ${size * 2} players marked present. You have ${present}.`
      )
    }
    setError('')
    updateDraw(last => {
      const byId = new Map(players.map(p => [p.id, p]))
      const result = generateTeams(players, {
        teamSize: size,
        mode,
        previousTeams: (last?.teams || []).map(ids => ids.map(id => byId.get(id)).filter(Boolean)),
        lockedIds: new Set(last?.locked),
        waitingIds: new Set(last?.sitOut)
      })
      return {
        id: Date.now(),
        size,
        mode,
        recorded: [],
        locked: last?.locked || [],
        teams: result.teams.map(t => t.map(p => p.id)),
        sitOut: result.sitOut.map(p => p.id)
      }
    })
    setView('teams')
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented label="Shuffle game view" options={VIEWS} value={view} onChange={setView} />
        <Link to="/shuffle" className="dh-link min-h-[44px] text-sm">
          View public page <ArrowRight size={16} />
        </Link>
      </div>
      {missing && (
        <ErrorNote>
          One setup step is left: run supabase-updates/2_shuffle_draw.sql in the Supabase SQL
          Editor, then reload this page. Until then, players can't see the teams you draw.
        </ErrorNote>
      )}
      {!loadingEvents && (
        <p
          className={`rounded-[9px] px-4 py-3 text-sm leading-[21px] font-medium ${event ? 'bg-[#DCF8E9] text-[#006444]' : 'bg-[#FFF8D8] text-[#635113]'}`}
        >
          {event ? (
            <>
              <b>Player check-in is open</b> for {event.name}. To close it, change its status in the
              Tournaments tab.
            </>
          ) : (
            <>
              <b>Player check-in is closed.</b> To open it, create a tournament with the type
              Shuffle Game, or set an existing one to OPEN. You can still add players here yourself.
            </>
          )}
        </p>
      )}
      <ErrorNote>{error}</ErrorNote>

      {view === 'players' && (
        <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-1 2xl:grid-cols-[minmax(0,1fr)_398px] lg:grid-rows-[auto_1fr] gap-4 sm:gap-x-6 sm:gap-y-5 items-start">
          <CheckIn run={run} />
          <div className="min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-2 xl:col-auto xl:row-auto 2xl:col-start-2 2xl:row-start-1 2xl:row-span-2">
            <DrawSettings {...{ size, setSize, mode, setMode, present, generate }} />
          </div>
          <PlayerPool
            players={players}
            present={present}
            run={run}
            isAdmin
            loading={loadingPlayers}
          />
        </div>
      )}
      {view === 'teams' &&
        (loading || loadingPlayers ? (
          <SkeletonCards />
        ) : draw ? (
          <Teams
            {...{ draw, updateDraw, players, generate, run }}
            isAdmin
            onLeaderboard={() => setView('leaderboard')}
          />
        ) : (
          <EmptyState>
            <p>No teams drawn yet.</p>
            <button type="button" onClick={generate} className="dh-btn-primary mt-4">
              <Shuffle size={20} /> Generate Teams
            </button>
          </EmptyState>
        ))}
      {view === 'leaderboard' && (
        <Leaderboard players={players} run={run} isAdmin loading={loadingPlayers} />
      )}
    </div>
  )
}
