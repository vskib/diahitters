import { createBracket, createKnockoutFromPools } from './bracket.js'
import { manilaToday } from './format.js'
import { podium } from './podium.js'
import { bookings } from './schedule.js'

/** A made-up tournament for showing the site. Nothing here is read from or saved to the database. */
export const SAMPLE = {
  id: 'sample', name: 'Demo Tournament', type: 'REGULAR', status: 'COMPLETED',
  date: manilaToday(), start_time: '08:00', venue: 'Demo Covered Court',
  divisions: ['Womens'], max_teams_per_division: 10, registration_fee: 1500,
  format: 'Round Robin + Knockout', points_to_win: 21, win_by_two: true, best_of: 1, third_set_points: 15,
  rules: ['Be at your court 15 minutes before your match.', 'The top two teams of each pool reach the semifinals.']
}

/** Goes on shared pictures, where the page's own notice can't be seen. */
export const SAMPLE_RESULT = { ...SAMPLE, name: 'Demo only, not a real result' }

// The clubs of the 2026 PVL All-Filipino Conference, credited in TEAM_CREDITS in src/lib/site.js. The first
// team is the champion and the rest are alphabetical. The better seed wins, apart from one upset.
const TEAMS = [
  'Creamline Cool Smashers', 'Akari Chargers', 'Capital1 Solar Spikers', 'Choco Mucho Flying Titans', 'Cignal Super Spikers',
  'Farm Fresh Foxies', 'Galeries Tower Highrisers', 'Nxled Chameleons', 'PLDT High Speed Hitters', 'Zus Coffee Thunderbelles'
]
const UPSET = '8>1'
// The loser's points in the first seed's pool matches. It ends level on wins with the fourth seed, with a worse
// point difference, and still leads the pool because it won their match.
const LOSER_POINTS = { '1>4': 19, '1>5': 19, '1>9': 19, [UPSET]: 11 }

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

function finish (m, i) {
  const { team_a_id: a, team_b_id: b } = m
  const aWins = UPSET === `${a}>${b}` || (Number(a) < Number(b) && UPSET !== `${b}>${a}`)
  const lost = LOSER_POINTS[aWins ? `${a}>${b}` : `${b}>${a}`] ?? 11 + (i * 5) % 9 // 11 to 19
  return {
    ...m, division: 'Womens', status: 'FINISHED', set_scores: [], team_a: named(a), team_b: named(b),
    score_a: aWins ? 21 : lost, score_b: aWins ? lost : 21, winner_id: aWins ? a : b
  }
}

/** Every match of the demo, from pool play to the final. */
export function sampleMatches () {
  const timing = { start: `${SAMPLE.date}T08:00:00+08:00`, courts: 3, minutes: 40 }
  const rows = createBracket(SAMPLE.format, TEAMS.map((_, i) => String(i + 1)), timing)
  const start = new Date(Math.max(...bookings(rows).map(b => b.end))).toISOString()
  const pools = rows.map(finish)

  const [first, second, final] = createKnockoutFromPools(pools, { ...timing, start })
  const semis = [finish(first, 7), finish(second, 3)]
  for (const m of semis) final[m.next_slot === 'A' ? 'team_a_id' : 'team_b_id'] = m.winner_id
  return [...pools, ...semis, finish(final, 5)]
}

/** What the Awards page shows for the demo. */
export function sampleAwards (matches) {
  const award = (title, number, seed) => ({ id: title, title, player_name: playerName(number), team_name: teamName(seed) })
  return {
    division: 'Womens',
    places: podium(matches),
    awards: [award('Most Valuable Player', 10, 1), award('Best Setter', 3, 2), award('Best Libero', 1, 1)],
    leaders: Object.entries(LEADERS).flatMap(([kind, list]) =>
      list.map(([number, seed, total], i) => ({ kind, place: i + 1, player_name: playerName(number), team_name: teamName(seed), total })))
  }
}
