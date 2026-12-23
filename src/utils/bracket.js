import { uuid } from '../lib/uuid.js'
import { placeMatches } from './schedule.js'
import { totalPoints } from './scoring.js'

/**
 * Builds the rows of the `matches` table for each tournament format.
 *
 * While building, a match's two sides are "sources": a team, a bye, or the
 * winner/loser of an earlier match. Byes are then collapsed, so no empty
 * matches are ever saved, and the sources become next_match links.
 */

const BYE = { bye: true }
const team = (id, seed) => ({ team: id, seed })
const winnerOf = match => ({ match, out: 'winner' })
const loserOf = match => ({ match, out: 'loser' })

const ROUND_NAMES = { 1: 'Final', 2: 'Semifinal', 4: 'Quarterfinal' }
const roundName = matchCount => ROUND_NAMES[matchCount] || `Round of ${matchCount * 2}`

const newMatch = (round_name, round_order, slot_index, a, b) =>
  ({ id: uuid(), round_name, round_order, slot_index, a, b })

const chunkPairs = list =>
  Array.from({ length: list.length / 2 }, (_, i) => [list[i * 2], list[i * 2 + 1]])

/** Seed order that keeps top seeds apart: 8 -> [1,8,4,5,2,7,3,6]. */
function seedOrder (size) {
  let order = [1]
  while (order.length < size) {
    const sum = order.length * 2 + 1
    order = order.flatMap(s => [s, sum - s])
  }
  return order
}

function firstRound (ids) {
  const size = 2 ** Math.ceil(Math.log2(ids.length))
  return chunkPairs(seedOrder(size).map(s => (s <= ids.length ? team(ids[s - 1], s) : BYE)))
}

function buildSingle (ids, startOrder = 1) {
  const all = []
  let pairs = firstRound(ids)
  let order = startOrder
  while (true) {
    const round = pairs.map(([a, b], i) => newMatch(roundName(pairs.length), order, i, a, b))
    all.push(...round)
    if (round.length === 1) return all
    pairs = chunkPairs(round.map(winnerOf))
    order++
  }
}

function buildDouble (ids) {
  if (ids.length < 3) return buildSingle(ids)
  const all = []
  let order = 1
  let lowerNumber = 1
  const addRound = (name, pairs) => {
    const round = pairs.map(([a, b], i) => newMatch(name, order, i, a, b))
    order++
    all.push(...round)
    return round
  }
  const addLower = pairs => addRound(`Lower Round ${lowerNumber++}`, pairs)

  let upper = addRound(roundName(firstRound(ids).length), firstRound(ids))
  let lower = addLower(chunkPairs(upper.map(loserOf)))
  while (upper.length > 1) {
    const pairs = chunkPairs(upper.map(winnerOf))
    upper = addRound(pairs.length === 1 ? 'Upper Final' : roundName(pairs.length), pairs)
    // Reversed so teams don't immediately meet the opponent who sent them down.
    const dropping = upper.map(loserOf).reverse()
    lower = addLower(lower.map((m, i) => [winnerOf(m), dropping[i]]))
    if (lower.length > 1) lower = addLower(chunkPairs(lower.map(winnerOf)))
  }
  addRound('Final', [[winnerOf(upper[0]), winnerOf(lower[0])]])
  return all
}

function buildPools (ids) {
  const poolCount = ids.length < 6 ? 1 : 2 ** Math.floor(Math.log2(ids.length / 3))
  const pools = Array.from({ length: poolCount }, () => [])
  ids.forEach((id, i) => {
    const lap = Math.floor(i / poolCount)
    const n = i % poolCount
    pools[lap % 2 ? poolCount - 1 - n : n].push(team(id, i + 1))
  })

  const all = []
  pools.forEach((pool, p) => {
    // Circle method: everyone plays everyone, at most once per round.
    let ring = pool.length % 2 ? [...pool, null] : [...pool]
    let slot = 0
    for (let r = 1; r < ring.length; r++) {
      for (let i = 0; i < ring.length / 2; i++) {
        const a = ring[i]
        const b = ring[ring.length - 1 - i]
        if (a && b) all.push(newMatch(`Pool ${String.fromCharCode(65 + p)}`, r, slot++, a, b))
      }
      ring = [ring[0], ring[ring.length - 1], ...ring.slice(1, -1)]
    }
  })
  return all
}

/** Removes matches that contain a bye and links the rest together. */
function linkMatches (built) {
  const resolve = source => (source.match?.result ? source.match.result[source.out] : source)
  const kept = []
  for (const m of built) {
    m.a = resolve(m.a)
    m.b = resolve(m.b)
    if (m.a.bye) m.result = { winner: m.b, loser: BYE }
    else if (m.b.bye) m.result = { winner: m.a, loser: BYE }
    else kept.push(m)
  }

  const rows = new Map(kept.map(m => [m.id, {
    id: m.id,
    round_name: m.round_name,
    round_order: m.round_order,
    slot_index: m.slot_index,
    team_a_id: m.a.team || null,
    team_b_id: m.b.team || null,
    seed_a: m.a.seed || null,
    seed_b: m.b.seed || null,
    next_match_id: null,
    next_slot: null,
    loser_next_match_id: null,
    loser_next_slot: null
  }]))
  for (const m of kept) {
    for (const [slot, source] of [['A', m.a], ['B', m.b]]) {
      if (!source.match) continue
      const prefix = source.out === 'winner' ? 'next' : 'loser_next'
      const feeder = rows.get(source.match.id)
      feeder[`${prefix}_match_id`] = m.id
      feeder[`${prefix}_slot`] = slot
    }
  }
  return [...rows.values()]
}

/** Short name such as "QF 2". */
export const matchCode = m => {
  const short = { Quarterfinal: 'QF', Semifinal: 'SF' }[m.round_name]
  if (short) return `${short} ${m.slot_index + 1}`
  return /^(Final|Upper Final)$/.test(m.round_name) ? m.round_name : `${m.round_name} #${m.slot_index + 1}`
}

/** Seeds are saved where a team enters the bracket; this finds them for later rounds too. */
export function seedMap (matches) {
  const seeds = {}
  for (const m of matches) {
    if (m.seed_a && m.team_a_id) seeds[m.team_a_id] = m.seed_a
    if (m.seed_b && m.team_b_id) seeds[m.team_b_id] = m.seed_b
  }
  return seeds
}

/** What to show for an empty side: "Winner of QF 2". */
export function waitingFor (match, slot, matches) {
  const winner = matches.find(m => m.next_match_id === match.id && m.next_slot === slot)
  if (winner) return `Winner of ${matchCode(winner)}`
  const loser = matches.find(m => m.loser_next_match_id === match.id && m.loser_next_slot === slot)
  return loser ? `Loser of ${matchCode(loser)}` : 'To be decided'
}

/** teamIds are in seed order. Needs at least 2. */
export function createBracket (format, teamIds, timing) {
  const build = {
    'Double Elimination': buildDouble,
    'Round Robin + Knockout': buildPools
  }[format] || buildSingle
  return placeMatches(linkMatches(build(teamIds)), timing)
}

const byDifference = (a, b) => b.setDiff - a.setDiff || (b.pf - b.pa) - (a.pf - a.pa) || b.pf - a.pf

/**
 * Orders teams with the same number of wins by the matches between them. Three teams that beat
 * each other in a circle can't be split that way, so set and point differences decide.
 */
function breakTie (rows, finished) {
  if (rows.length < 2) return rows
  const ids = new Set(rows.map(r => r.id))
  const between = finished.filter(m => ids.has(m.team_a_id) && ids.has(m.team_b_id))
  const groups = groupBy(rows, r => between.filter(m => m.winner_id === r.id).length)
  if (groups.length === 1) return [...rows].sort(byDifference)
  return groups.flatMap(g => breakTie(g, finished))
}

/** Splits rows into groups with the same count, highest first. */
function groupBy (rows, count) {
  const groups = new Map()
  for (const r of rows) groups.set(count(r), [...(groups.get(count(r)) || []), r])
  return [...groups].sort(([a], [b]) => b - a).map(([, g]) => g)
}

/** Pool tables from finished matches: wins, then results between the tied teams, set difference, point difference and points. */
export function poolStandings (matches) {
  const pools = {}
  for (const m of matches.filter(m => m.round_name.startsWith('Pool '))) {
    const table = (pools[m.round_name] ||= {})
    const [a, b] = totalPoints(m)
    const sets = (m.sets_a || 0) - (m.sets_b || 0)
    for (const [id, side, mine, theirs, setDiff] of [
      [m.team_a_id, m.team_a, a, b, sets],
      [m.team_b_id, m.team_b, b, a, -sets]
    ]) {
      if (!id) continue
      const row = (table[id] ||= { id, name: side?.team_name || 'TBD', played: 0, wins: 0, setDiff: 0, pf: 0, pa: 0 })
      if (m.status !== 'FINISHED') continue
      row.played++
      row.setDiff += setDiff
      row.pf += mine
      row.pa += theirs
      if (m.winner_id === id) row.wins++
    }
  }
  return Object.entries(pools)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, table]) => ({
      name,
      rows: groupBy(Object.values(table), r => r.wins)
        .flatMap(g => breakTie(g, matches.filter(m => m.round_name === name && m.status === 'FINISHED')))
    }))
}

/** Says in plain words why teams with the same number of wins are in this order. */
export function tieNotes (pool, matches) {
  return groupBy(pool.rows.filter(r => r.played), r => r.wins).filter(g => g.length > 1).map(g => {
    const wins = `${g[0].wins} ${g[0].wins === 1 ? 'win' : 'wins'}`
    if (g.length > 2) return `${g.length} teams have ${wins}. They are ranked by the matches between them, then by who has the better score difference.`
    const [a, b] = g
    const won = matches.some(m => m.round_name === pool.name && m.status === 'FINISHED' && m.winner_id === a.id && [m.team_a_id, m.team_b_id].includes(b.id))
    return `${a.name} and ${b.name} both have ${wins}. ${a.name} ${won ? 'is ahead because it won the match between them.' : 'is ahead on score difference.'}`
  })
}

/** Top two of each pool, seeded so pool-mates can't meet in the first round. Empty when fewer than two teams are left. */
export function createKnockoutFromPools (matches, timing, withdrawn = []) {
  const standings = poolStandings(matches).map(p => ({ ...p, rows: p.rows.filter(r => !withdrawn.includes(r.id)) }))
  const ids = [...standings.map(p => p.rows[0]), ...standings.map(p => p.rows[1])]
    .filter(Boolean).map(r => r.id)
  if (ids.length < 2) return []
  const lastPoolRound = Math.max(...matches.map(m => m.round_order))
  return placeMatches(linkMatches(buildSingle(ids, lastPoolRound + 1)), timing)
}
