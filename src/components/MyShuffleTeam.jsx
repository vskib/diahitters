import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient.js'
import { useShuffle } from '../lib/useShuffle.js'
import { placeInDraw, teamName } from '../utils/shuffleTeam.js'

const GREEN = 'bg-[#DCF8E9] text-[#006444]'
const YELLOW = 'bg-[#FFF8D8] text-[#635113]'

/** An approved player's team in the latest draw. It changes by itself when the organizers draw again. */
export default function MyShuffleTeam({ code, tournamentId }) {
  const [playerId, setPlayerId] = useState(null) // stays null until 22_shuffle_my_team.sql has been run
  const { players, draw } = useShuffle({ id: tournamentId })
  useEffect(() => {
    let current = true
    supabase
      .rpc('shuffle_player', { p_code: code })
      .then(({ data }) => current && setPlayerId(data || null))
    return () => {
      current = false
    }
  }, [code])

  const me = players.find(p => p.id === playerId)
  const place = me && placeInDraw(draw, playerId)
  if (place && !place.sitOut) {
    const mates = draw.teams[place.team]
      .map(id => players.find(p => p.id === id))
      .filter(p => p && p.id !== playerId)
    return (
      <section aria-live="polite" className="rounded-xl border border-line overflow-hidden">
        <div className={`px-4 py-4 ${place.team % 2 ? 'bg-gold' : 'bg-royal text-white'}`}>
          <p className="text-sm font-semibold">You're on</p>
          <p className="dh-heading text-[28px] leading-9">{teamName(place.team)}</p>
          <p className="text-sm font-semibold">Playing against {teamName(place.opponent)}</p>
        </div>
        <div className="px-4 py-3">
          <h3 className="text-[13px] font-semibold text-muted">Your teammates</h3>
          <ul className="mt-1 divide-y divide-rule">
            {mates.map(p => (
              <li key={p.id} className="flex justify-between gap-3 py-2 text-[15px]">
                <span className="min-w-0 break-words font-semibold">{p.player_name}</span>
                <span className="text-muted">{p.position}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    )
  }

  let style = GREEN
  let text =
    "You're in the game. Tell the organizers when you arrive, so they can add you to the draw."
  if (place) {
    style = YELLOW
    text = "You're sitting out this round. You go first in the next draw."
  } else if (me?.checked_in) {
    text = draw
      ? "You're marked present, but you weren't in the latest draw. Your team shows here after the next one."
      : "You're marked present. Your team shows here once the organizers draw the teams."
  }
  return (
    <p
      aria-live="polite"
      className={`rounded-[9px] px-3.5 py-[13px] sm:px-4 text-sm leading-[21px] font-medium ${style}`}
    >
      {text}
    </p>
  )
}
