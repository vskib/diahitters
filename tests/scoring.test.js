import test from 'node:test'
import assert from 'node:assert/strict'
import { createKnockoutFromPools, poolStandings } from '../src/utils/bracket.js'
import { isWon, mainScore, resultText, scoreText, scoringText, setsText, totalPoints } from '../src/utils/scoring.js'
import { startsIn, teamRoad } from '../src/utils/road.js'

const t1 = { points_to_win: 21, win_by_two: true, best_of: 1, third_set_points: 15 }
const t3 = { ...t1, points_to_win: 25, best_of: 3 }

test('rules read naturally', () => {
  assert.equal(scoringText(t1), 'First to 21 points, win by 2')
  assert.equal(scoringText({ ...t1, points_to_win: null }), '')
  assert.equal(scoringText({ points_to_win: 21, win_by_two: false }), 'First to 21 points')
  assert.equal(scoringText(t3), 'Best of 3 sets: first to 25 points, win by 2. The third set goes to 15')
  assert.equal(scoringText({ ...t3, points_to_win: null }), 'Best of 3 sets')
})

test('only the third set uses the shorter limit', () => {
  assert.equal(isWon(15, 10, t3, { set_scores: [[25, 20]] }), false)
  assert.equal(isWon(15, 10, t3, { set_scores: [[25, 20], [20, 25]] }), true)
  assert.equal(isWon(15, 14, t3, { set_scores: [[25, 20], [20, 25]] }), false)
  assert.equal(isWon(21, 19, t1, {}), true)
})

test('scores shown for single sets, live sets and finished sets', () => {
  assert.deepEqual(mainScore({ status: 'FINISHED', score_a: 21, score_b: 18, set_scores: [] }), [21, 18])
  const m = { status: 'LIVE', score_a: 3, score_b: 5, sets_a: 1, sets_b: 0, set_scores: [[25, 20]] }
  assert.deepEqual([mainScore(m), setsText(m), totalPoints(m)], [[3, 5], 'Sets 1–0 · 25–20', [28, 25]])
  assert.deepEqual(mainScore({ ...m, status: 'FINISHED', sets_a: 2 }), [2, 0])
})

const pool = (a, b, extra) => ({ round_name: 'Pool A', status: 'FINISHED', team_a_id: a, team_b_id: b, score_a: 0, score_b: 0, ...extra })
test('pool order: wins, then sets, then points', () => {
  const best3 = (a, b, sets) => {
    const wins = sets.filter(([x, y]) => x > y).length
    return pool(a, b, { set_scores: sets, sets_a: wins, sets_b: sets.length - wins, winner_id: wins === 2 ? a : b })
  }
  const [{ rows }] = poolStandings([
    best3('x', 'y', [[25, 23], [25, 23]]),
    best3('y', 'z', [[25, 1], [1, 25], [15, 13]]),
    best3('z', 'x', [[25, 1], [20, 25], [15, 13]])
  ])
  assert.deepEqual(rows.map(r => [r.id, r.wins, r.setDiff]), [['x', 1, 1], ['z', 1, 0], ['y', 1, -1]])
  const [single] = poolStandings([pool('p', 'q', { score_a: 21, score_b: 10, winner_id: 'p' })])
  assert.deepEqual(single.rows.map(r => [r.id, r.setDiff, r.pf - r.pa]), [['p', 0, 11], ['q', 0, -11]])
})

const sf = { id: 'sf', round_name: 'Semifinal', team_a_id: 'me', team_b_id: 'you', next_match_id: 'f', next_slot: 'A', status: 'SCHEDULED', scheduled_at: '2027-02-20T02:00Z' }
const f = { id: 'f', round_name: 'Final', status: 'SCHEDULED', scheduled_at: '2027-02-20T04:00Z' }
test('a team sees its next match and the road after it', () => {
  const qf = { id: 'qf', round_name: 'Quarterfinal', team_a_id: 'me', team_b_id: 'z', winner_id: 'me', status: 'FINISHED', scheduled_at: '2027-02-20T00:00Z' }
  const road = teamRoad([f, sf, qf], 'me')
  assert.deepEqual([road.next.id, road.played.map(m => m.id), road.path], ['sf', ['qf'], [{ match: f, slot: 'A' }]])
  const out = teamRoad([{ ...sf, status: 'FINISHED', winner_id: 'you' }, f], 'me')
  assert.deepEqual([out.next, out.lost, out.champion], [null, true, false])
  const won = teamRoad([{ ...f, team_a_id: 'me', status: 'FINISHED', winner_id: 'me' }], 'me')
  assert.deepEqual([won.champion, won.lost], [true, false])
  assert.equal(teamRoad([f], 'me').next, null)
})

test('time until a match', () => {
  const now = Date.parse('2027-02-20T00:00Z')
  const at = m => new Date(now + m * 60000).toISOString()
  assert.deepEqual([1, 25, 60, 95, 0, 2000].map(m => startsIn(at(m), now)),
    ['in 1 minute', 'in 25 minutes', 'in 1 hour', 'in 1 hour 35 min', 'about to start', ''])
})

test('forfeits show no invented score, and keep points that were played', () => {
  const noShow = { status: 'FINISHED', by_forfeit: true, score_a: 0, score_b: 0, set_scores: [] }
  assert.deepEqual([mainScore(noShow), scoreText(noShow), resultText(noShow), totalPoints(noShow)], [['–', '–'], 'Forfeit', 'Won by forfeit', [0, 0]])
  const partial = { ...noShow, score_a: 7, score_b: 9 }
  assert.deepEqual([scoreText(partial), resultText(partial)], ['7–9', 'Won by forfeit'])
  const sets = { ...partial, sets_a: 1, sets_b: 0, set_scores: [[25, 20]] }
  assert.equal(resultText(sets), 'Sets 1–0 · 25–20 · Won by forfeit')
})

test('the knockout skips withdrawn teams and never hangs with too few', () => {
  const pool = [['a', 'b'], ['a', 'c'], ['b', 'c']].map(([a, b], i) => ({
    round_name: 'Pool A', round_order: i + 1, slot_index: i, team_a_id: a, team_b_id: b, winner_id: a, status: 'FINISHED', score_a: 25, score_b: 10
  }))
  const timing = { start: '2027-01-01T08:00:00+08:00', courts: 1, minutes: 60, booked: [] }
  const [final] = createKnockoutFromPools(pool, timing, ['a'])
  assert.deepEqual([final.round_name, final.team_a_id, final.team_b_id], ['Final', 'b', 'c'])
  assert.deepEqual(createKnockoutFromPools(pool, timing, ['a', 'b']), [])
})
