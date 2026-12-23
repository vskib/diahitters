import { createBracket, createKnockoutFromPools } from './bracket.js'
import { manilaToday } from './format.js'
import { podium } from './podium.js'
import { bookings } from './schedule.js'

/** Made-up tournaments for showing the site. Nothing here is read from or saved to the database. */
export const SAMPLE = {
  id: 'sample', name: 'Demo Tournament', type: 'REGULAR', status: 'COMPLETED',
  date: manilaToday(), start_time: '08:00', venue: 'Demo Covered Court',
  divisions: ['Womens'], max_teams_per_division: 10, registration_fee: 1500,
  format: 'Round Robin + Knockout', points_to_win: 25, win_by_two: true, best_of: 1, third_set_points: 15,
  rules: ['Be at your court 15 minutes before your match.', 'The top two teams of each pool reach the semifinals.']
}

/** The same teams in a One Day League. */
export const SAMPLE_ODL = {
  ...SAMPLE, id: 'sample-odl', name: 'Demo ODL', type: 'ODL', format: 'Single Elimination',
  rules: ['Be at your court 15 minutes before your match.', 'A team that loses a match is out.']
}

/** For shared pictures, where the page's own notice can't be seen. */
export const asDemoResult = tournament => ({ ...tournament, name: 'Demo only, not a real result' })

// The clubs of the 2026 PVL All-Filipino Conference, credited in TEAM_CREDITS in src/lib/site.js. The first
// team is the champion and the rest are alphabetical. The better seed wins, apart from one upset in pool play.
const TEAMS = [
  'Creamline Cool Smashers', 'Akari Chargers', 'Capital1 Solar Spikers', 'Choco Mucho Flying Titans', 'Cignal Super Spikers',
  'Farm Fresh Foxies', 'Galeries Tower Highrisers', 'Nxled Chameleons', 'PLDT High Speed Hitters', 'Zus Coffee Thunderbelles'
]
const UPSET = '8>1'
// The loser's points in the first seed's pool matches. It ends level on wins with the fourth seed, with a worse
// point difference, and still leads the pool because it won their match.
const LOSER_POINTS = { '1>4': 23, '1>5': 23, '1>9': 23, [UPSET]: 15 }

// [jersey number, team's seed, total]. Numbers only, so no real player is given a made-up record.
const LEADERS = {
  ACE: [[7, 1, 9], [11, 2, 7], [4, 4, 6], [15, 3, 5], [2, 1, 4]],
  KILL: [[10, 1, 38], [8, 2, 33], [15, 3, 27], [12, 4, 25], [7, 1, 21]],
  BLOCK: [[18, 2, 12], [2, 1, 11], [5, 3, 8], [12, 4, 7], [9, 5, 6]]
}
const playerName = number => `Player No. ${number}`

// A team's id is its seed.
const teamName = id => TEAMS[id - 1]
const named = id => ({ id, team_name: teamName(id) })

/** Finishes a match. The better seed wins unless aWins says otherwise, and the winner is always 2 ahead. */
function play (m, lost, aWins = Number(m.team_a_id) < Number(m.team_b_id)) {
  const { team_a_id: a, team_b_id: b } = m
  const won = Math.max(SAMPLE.points_to_win, lost + 2)
  return {
    ...m, division: 'Womens', status: 'FINISHED', set_scores: [], team_a: named(a), team_b: named(b),
    score_a: aWins ? won : lost, score_b: aWins ? lost : won, winner_id: aWins ? a : b
  }
}

const variedPoints = i => 15 + (i * 5) % 9 // 15 to 23

function playPools (rows) {
  return rows.map((m, i) => {
    const [ab, ba] = [`${m.team_a_id}>${m.team_b_id}`, `${m.team_b_id}>${m.team_a_id}`]
    const aWins = ab === UPSET || (Number(m.team_a_id) < Number(m.team_b_id) && ba !== UPSET)
    return play(m, LOSER_POINTS[aWins ? ab : ba] ?? variedPoints(i), aWins)
  })
}

/** Plays every round in order, sending each winner to its next match. The final goes past 25, to 27–25. */
function playKnockout (rows) {
  const played = []
  for (const [i, m] of [...rows].sort((x, y) => x.round_order - y.round_order).entries()) {
    const done = play(m, m.next_match_id ? variedPoints(i + 4) : 25)
    const next = rows.find(r => r.id === m.next_match_id)
    if (next) next[m.next_slot === 'A' ? 'team_a_id' : 'team_b_id'] = done.winner_id
    played.push(done)
  }
  return played
}

/** Every match of a demo: SAMPLE or SAMPLE_ODL. */
export function sampleMatches (tournament) {
  const timing = { start: `${tournament.date}T08:00:00+08:00`, courts: 3, minutes: 40 }
  const rows = createBracket(tournament.format, TEAMS.map((_, i) => String(i + 1)), timing)
  if (tournament.format !== 'Round Robin + Knockout') return playKnockout(rows)
  const start = new Date(Math.max(...bookings(rows).map(b => b.end))).toISOString()
  const pools = playPools(rows)
  return [...pools, ...playKnockout(createKnockoutFromPools(pools, { ...timing, start }))]
}

/** What the Awards page shows for a demo. */
export function sampleAwards (tournament, matches) {
  const award = (title, number, seed) => ({ id: title, title, player_name: playerName(number), team_name: teamName(seed) })
  const share = tournament.type === 'ODL' ? 0.5 : 1 // teams play about half as many matches
  return {
    division: 'Womens',
    places: podium(matches),
    awards: [award('Most Valuable Player', 10, 1), award('Best Setter', 3, 2), award('Best Libero', 1, 1)],
    leaders: Object.entries(LEADERS).flatMap(([kind, list]) => list.map(([number, seed, total], i) =>
      ({ kind, place: i + 1, player_name: playerName(number), team_name: teamName(seed), total: Math.ceil(total * share) })))
  }
}
