import { useState } from 'react'
import { Link } from 'react-router-dom'
import { QrCode, Shuffle } from '../icons.js'
import { plainError } from '../../lib/errors.js'
import { supabase } from '../../lib/supabaseClient.js'
import { useShuffle } from '../../lib/useShuffle.js'
import { currentShuffle, hasTeams, isAccepting } from '../../utils/format.js'
import { generateTeams } from '../../utils/shuffleAlgorithm.js'
import { AddPlayer, DrawSettings, Leaderboard, PlayerPool, Teams } from '../ShuffleParts.jsx'
import { SkeletonCards } from '../Skeleton.jsx'
import TicketScanner from '../TicketScanner.jsx'
import { EmptyState, ErrorNote, Segmented } from '../ui.jsx'

const VIEWS = [
  { value: 'players', label: 'Players' },
  { value: 'teams', label: 'Teams' },
  { value: 'leaderboard', label: 'Leaderboard' }
]

export default function ShuffleTab({ tournaments, loadingEvents }) {
  const [picked, setPicked] = useState('')
  const games = tournaments.filter(t => !hasTeams(t))
  const event = games.find(t => t.id === picked) || currentShuffle(tournaments)
  const open = Boolean(event && isAccepting(event))
  const [view, setView] = useState('players')
  const [scanning, setScanning] = useState(false)
  const [size, setSize] = useState(6)
  const [mode, setMode] = useState('position')
  const { players, draw, loading, loadingPlayers, missing, error, setError, run, updateDraw } =
    useShuffle(event)
  const present = players.filter(p => p.checked_in).length

  const scanned = async code => {
    if (code.startsWith('DH-'))
      return { title: 'This is a team ticket.', detail: 'Scan it in the Teams tab.' }
    const { data, error } = await supabase
      .from('shuffle_registrations')
      .select('*')
      .eq('tracking_code', code)
    if (error) return { title: "That wasn't checked.", detail: plainError(error) }
    const [found] = data
    if (!found) return { title: `No player has the code ${code}.` }
    const title = `${found.player_name}:`
    if (found.tournament_id !== event.id)
      return { title, detail: 'this ticket is for a different game.' }
    if (found.payment_status !== 'APPROVED')
      return {
        title,
        detail:
          found.payment_status === 'REJECTED'
            ? 'the payment was rejected.'
            : "the payment hasn't been approved yet. Review it in Pending Payments."
      }
    const player = players.find(p => p.id === found.player_id)
    if (!player) return { title, detail: 'removed from the player pool.' }
    if (player.checked_in) return { title, detail: 'already marked present.' }
    const ok = await run(
      supabase.from('shuffle_players').update({ checked_in: true }).eq('id', player.id),
      ['check', 'Player present', player.player_name]
    )
    return ok
      ? { ok, title, detail: 'marked present.' }
      : { title, detail: "that wasn't saved. Try again." }
  }

  const generate = () => {
    if (present < size * 2) {
      setView('players')
      return setError(
        `${size}v${size} needs at least ${size * 2} players marked present. You have ${present}.`
      )
    }
    setError('')
    updateDraw(
      last => {
        const byId = new Map(players.map(p => [p.id, p]))
        const result = generateTeams(players, {
          teamSize: size,
          mode,
          previousTeams: (last?.teams || []).map(ids =>
            ids.map(id => byId.get(id)).filter(Boolean)
          ),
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
      },
      ['shuffle', 'Teams drawn', `${present} players present`]
    )
    setView('teams')
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented label="Shuffle game view" options={VIEWS} value={view} onChange={setView} />
        <Link
          to={event ? `/shuffle?tournament=${event.id}` : '/shuffle'}
          className="dh-link min-h-[44px] text-sm"
        >
          View public page
        </Link>
      </div>
      {games.length > 1 && (
        <select
          aria-label="Shuffle game"
          className="dh-input !w-full sm:!w-auto max-w-full !font-semibold"
          value={event.id}
          onChange={e => setPicked(e.target.value)}
        >
          {games.map(t => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      )}
      {missing && (
        <ErrorNote>
          One setup step is left: run supabase-updates/2_shuffle_draw.sql in the Supabase SQL
          Editor, then reload this page. Until then, players can't see the teams you draw.
        </ErrorNote>
      )}
      {!loadingEvents && (
        <p
          className={`rounded-[9px] px-4 py-3 text-sm leading-[21px] font-medium ${open ? 'bg-[#DCF8E9] text-[#006444]' : 'bg-[#FFF8D8] text-[#635113]'}`}
        >
          {open ? (
            <>
              <b>Registration is open</b> for {event.name}. Players join the pool when you approve
              their payment. Mark them present when they arrive.
            </>
          ) : (
            <>
              <b>Registration is closed{event && <> for {event.name}</>}.</b> To open it,{' '}
              {event
                ? 'set its status to OPEN in the Tournaments tab and check its closing date.'
                : 'create a tournament with the type Shuffle Game.'}{' '}
              You can still add players here yourself.
            </>
          )}
        </p>
      )}
      <ErrorNote>{error}</ErrorNote>
      {event && view === 'players' && (
        <button
          type="button"
          onClick={() => setScanning(true)}
          className="dh-btn-primary w-full sm:w-auto"
        >
          <QrCode size={18} /> Scan tickets
        </button>
      )}
      {scanning && (
        <TicketScanner
          hint={`Point the camera at a player's ticket. They are marked present for ${event.name}.`}
          onCode={scanned}
          onClose={() => setScanning(false)}
        />
      )}

      <div key={view} className="t-page">
        {view === 'players' && (
          <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-1 2xl:grid-cols-[minmax(0,1fr)_398px] lg:grid-rows-[auto_1fr] gap-4 sm:gap-x-6 sm:gap-y-5 items-start">
            <AddPlayer key={event?.id} run={run} event={event} />
            <div className="min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-2 xl:col-auto xl:row-auto 2xl:col-start-2 2xl:row-start-1 2xl:row-span-2">
              <DrawSettings {...{ size, setSize, mode, setMode, present, generate }} />
            </div>
            <PlayerPool
              players={players}
              present={present}
              run={run}
              isAdmin
              loading={loadingPlayers || loadingEvents}
            />
          </div>
        )}
        {view === 'teams' &&
          (loading || loadingPlayers || loadingEvents ? (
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
          <Leaderboard
            players={players}
            run={run}
            isAdmin
            loading={loadingPlayers || loadingEvents}
          />
        )}
      </div>
    </div>
  )
}
