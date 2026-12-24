import test from 'node:test'
import assert from 'node:assert/strict'
import { createKnockoutFromPools, poolStandings, tieNotes } from '../src/utils/bracket.js'
import {
  endPop,
  isWon,
  mainScore,
  resultText,
  scoreText,
  scoringText,
  setsText,
  totalPoints
} from '../src/utils/scoring.js'
import { startsIn, teamRoad } from '../src/utils/road.js'

const t1 = { points_to_win: 21, win_by_two: true, best_of: 1, third_set_points: 15 }
const t3 = { ...t1, points_to_win: 25, best_of: 3 }

test('rules read naturally', () => {
  assert.equal(scoringText(t1), 'First to 21 points, win by 2')
  assert.equal(scoringText({ ...t1, points_to_win: null }), '')
  assert.equal(scoringText({ points_to_win: 21, win_by_two: false }), 'First to 21 points')
  assert.equal(
    scoringText(t3),
    'Best of 3 sets: first to 25 points, win by 2. The third set goes to 15'
  )
  assert.equal(scoringText({ ...t3, points_to_win: null }), 'Best of 3 sets')
})

test('only the third set uses the shorter limit', () => {
  assert.equal(isWon(15, 10, t3, { set_scores: [[25, 20]] }), false)
  assert.equal(
    isWon(15, 10, t3, {
      set_scores: [
        [25, 20],
        [20, 25]
      ]
    }),
    true
  )
  assert.equal(
    isWon(15, 14, t3, {
      set_scores: [
        [25, 20],
        [20, 25]
      ]
    }),
    false
  )
  assert.equal(isWon(21, 19, t1, {}), true)
})

test('scores shown for single sets, live sets and finished sets', () => {
  assert.deepEqual(
    mainScore({ status: 'FINISHED', score_a: 21, score_b: 18, set_scores: [] }),
    [21, 18]
  )
  const m = { status: 'LIVE', score_a: 3, score_b: 5, sets_a: 1, sets_b: 0, set_scores: [[25, 20]] }
  assert.deepEqual(
    [mainScore(m), setsText(m), totalPoints(m)],
    [[3, 5], 'Sets 1–0 · 25–20', [28, 25]]
  )
  assert.deepEqual(mainScore({ ...m, status: 'FINISHED', sets_a: 2 }), [2, 0])
})

const pool = (a, b, extra) => ({
  round_name: 'Pool A',
  status: 'FINISHED',
  team_a_id: a,
  team_b_id: b,
  score_a: 0,
  score_b: 0,
  ...extra
})
test('pool order: wins, then sets, then points', () => {
  const best3 = (a, b, sets) => {
    const wins = sets.filter(([x, y]) => x > y).length
    return pool(a, b, {
      set_scores: sets,
      sets_a: wins,
      sets_b: sets.length - wins,
      winner_id: wins === 2 ? a : b
    })
  }
  const [{ rows }] = poolStandings([
    best3('x', 'y', [
      [25, 23],
      [25, 23]
    ]),
    best3('y', 'z', [
      [25, 1],
      [1, 25],
      [15, 13]
    ]),
    best3('z', 'x', [
      [25, 1],
      [20, 25],
      [15, 13]
    ])
  ])
  assert.deepEqual(
    rows.map(r => [r.id, r.wins, r.setDiff]),
    [
      ['x', 1, 1],
      ['z', 1, 0],
      ['y', 1, -1]
    ]
  )
  const [single] = poolStandings([pool('p', 'q', { score_a: 21, score_b: 10, winner_id: 'p' })])
  assert.deepEqual(
    single.rows.map(r => [r.id, r.setDiff, r.pf - r.pa]),
    [
      ['p', 0, 11],
      ['q', 0, -11]
    ]
  )
})

test('teams level on wins are ranked by the matches between them', () => {
  const won = (a, b, loserPoints) => pool(a, b, { score_a: 21, score_b: loserPoints, winner_id: a })
  const order = matches => poolStandings(matches)[0].rows.map(r => r.id)
  // p and q both win two. q has the better difference, but p beat q.
  assert.deepEqual(
    order([
      won('q', 'r', 5),
      won('q', 's', 5),
      won('p', 'q', 19),
      won('p', 'r', 19),
      won('s', 'p', 10),
      won('r', 's', 19)
    ]).slice(0, 2),
    ['p', 'q']
  )
  // A circle of three falls back to point difference.
  assert.deepEqual(order([won('x', 'y', 5), won('y', 'z', 18), won('z', 'x', 19)]), ['x', 'z', 'y'])
  // Two teams level before they have met: the difference decides for now.
  const later = { ...pool('a', 'b'), status: 'LIVE', score_a: 9 }
  assert.deepEqual(order([won('a', 'c', 19), won('b', 'd', 5), later]).slice(0, 2), ['b', 'a'])
})

test('ties are explained in plain words', () => {
  const won = (a, b, loserPoints) =>
    pool(a, b, {
      team_a: { team_name: a.toUpperCase() },
      team_b: { team_name: b.toUpperCase() },
      score_a: 21,
      score_b: loserPoints,
      winner_id: a
    })
  const notes = matches => tieNotes(poolStandings(matches)[0], matches)
  assert.deepEqual(
    notes([
      won('p', 'q', 19),
      won('q', 'r', 5),
      won('s', 'p', 5),
      won('s', 'r', 5),
      won('s', 'q', 5)
    ]),
    ['P and Q both have 1 win. P is ahead because it won the match between them.']
  )
  assert.deepEqual(notes([won('a', 'c', 19), won('b', 'c', 5)]), [
    'B and A both have 1 win. B is ahead on score difference.'
  ])
  assert.match(
    notes([won('x', 'y', 5), won('y', 'z', 18), won('z', 'x', 19)])[0],
    /^3 teams have 1 win\./
  )
  assert.deepEqual(notes([{ ...won('a', 'b', 0), status: 'SCHEDULED' }]), [])
})

const sf = {
  id: 'sf',
  round_name: 'Semifinal',
  team_a_id: 'me',
  team_b_id: 'you',
  next_match_id: 'f',
  next_slot: 'A',
  status: 'SCHEDULED',
  scheduled_at: '2027-02-20T02:00Z'
}
const f = { id: 'f', round_name: 'Final', status: 'SCHEDULED', scheduled_at: '2027-02-20T04:00Z' }
test('a team sees its next match and the road after it', () => {
  const qf = {
    id: 'qf',
    round_name: 'Quarterfinal',
    team_a_id: 'me',
    team_b_id: 'z',
    winner_id: 'me',
    status: 'FINISHED',
    scheduled_at: '2027-02-20T00:00Z'
  }
  const road = teamRoad([f, sf, qf], 'me')
  assert.deepEqual(
    [road.next.id, road.played.map(m => m.id), road.path],
    ['sf', ['qf'], [{ match: f, slot: 'A' }]]
  )
  const out = teamRoad([{ ...sf, status: 'FINISHED', winner_id: 'you' }, f], 'me')
  assert.deepEqual([out.next, out.lost, out.champion], [null, true, false])
  const won = teamRoad([{ ...f, team_a_id: 'me', status: 'FINISHED', winner_id: 'me' }], 'me')
  assert.deepEqual([won.champion, won.lost], [true, false])
  assert.equal(teamRoad([f], 'me').next, null)
})

test('time until a match', () => {
  const now = Date.parse('2027-02-20T00:00Z')
  const at = m => new Date(now + m * 60000).toISOString()
  assert.deepEqual(
    [1, 25, 60, 95, 0, 2000].map(m => startsIn(at(m), now)),
    ['in 1 minute', 'in 25 minutes', 'in 1 hour', 'in 1 hour 35 min', 'about to start', '']
  )
})

test('forfeits show no invented score, and keep points that were played', () => {
  const noShow = { status: 'FINISHED', by_forfeit: true, score_a: 0, score_b: 0, set_scores: [] }
  assert.deepEqual(
    [mainScore(noShow), scoreText(noShow), resultText(noShow), totalPoints(noShow)],
    [['–', '–'], 'Forfeit', 'Won by forfeit', [0, 0]]
  )
  const partial = { ...noShow, score_a: 7, score_b: 9 }
  assert.deepEqual([scoreText(partial), resultText(partial)], ['7–9', 'Won by forfeit'])
  const sets = { ...partial, sets_a: 1, sets_b: 0, set_scores: [[25, 20]] }
  assert.equal(resultText(sets), 'Sets 1–0 · 25–20 · Won by forfeit')
})

test('the knockout skips withdrawn teams and never hangs with too few', () => {
  const pool = [
    ['a', 'b'],
    ['a', 'c'],
    ['b', 'c']
  ].map(([a, b], i) => ({
    round_name: 'Pool A',
    round_order: i + 1,
    slot_index: i,
    team_a_id: a,
    team_b_id: b,
    winner_id: a,
    status: 'FINISHED',
    score_a: 25,
    score_b: 10
  }))
  const timing = { start: '2027-01-01T08:00:00+08:00', courts: 1, minutes: 60, booked: [] }
  const [final] = createKnockoutFromPools(pool, timing, ['a'])
  assert.deepEqual([final.round_name, final.team_a_id, final.team_b_id], ['Final', 'b', 'c'])
  assert.deepEqual(createKnockoutFromPools(pool, timing, ['a', 'b']), [])
})

test('the pop-up after a finish tells a finished set from a won match', () => {
  const m = {
    team_a: { team_name: 'Aces' },
    team_b: { team_name: 'Diggers' },
    sets_a: 1,
    sets_b: 0,
    set_scores: [[25, 20]]
  }
  const best3 = { best_of: 3 }
  assert.deepEqual(endPop(m, best3, 18, 25), ['check', 'Set 2 finished', 'Diggers won it 25–18'])
  assert.deepEqual(endPop(m, best3, 25, 18), ['trophy', 'Aces wins', '2–0 in sets'])
  const first = { ...m, sets_a: undefined, set_scores: null }
  assert.deepEqual(endPop(first, best3, 25, 9), ['check', 'Set 1 finished', 'Aces won it 25–9'])
  assert.deepEqual(endPop(first, { best_of: 1 }, 19, 21), ['trophy', 'Diggers wins', '21–19'])
})
