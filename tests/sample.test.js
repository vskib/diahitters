import test from 'node:test'
import assert from 'node:assert/strict'
import { poolStandings } from '../src/utils/bracket.js'
import { findClashes } from '../src/utils/schedule.js'
import { isWon } from '../src/utils/scoring.js'
import { SAMPLE, SAMPLE_ODL, sampleAwards, sampleMatches } from '../src/utils/sample.js'
import { STATS } from '../src/utils/stats.js'

for (const [demo, count] of [
  [SAMPLE, 23],
  [SAMPLE_ODL, 9]
]) {
  test(`${demo.name} is complete and follows its own rules`, () => {
    const matches = sampleMatches(demo)
    assert.equal(matches.length, count)
    for (const m of matches) {
      const high = Math.max(m.score_a, m.score_b)
      assert.ok(isWon(m.score_a, m.score_b, demo, m) && m.team_a.team_name && m.team_b.team_name)
      assert.ok(
        high === 25 || Math.abs(m.score_a - m.score_b) === 2,
        'play stops as soon as a team has won'
      )
      assert.equal(m.winner_id, m.score_a > m.score_b ? m.team_a_id : m.team_b_id)
    }
    assert.deepEqual(findClashes(matches.map(m => ({ ...m, status: 'SCHEDULED' }))), [])

    const { places, leaders } = sampleAwards(demo, matches)
    assert.deepEqual(
      places.map(p => p.place),
      [1, 2, 3]
    )
    assert.equal(places[0].teams[0].name, 'Creamline Cool Smashers')
    assert.deepEqual([...new Set(leaders.map(l => l.kind))].sort(), STATS.map(s => s.kind).sort())
  })
}

test('the demo shows the head-to-head rule', () => {
  const [first, second] = poolStandings(sampleMatches(SAMPLE))[0].rows
  assert.equal(first.wins, second.wins)
  assert.ok(first.pf - first.pa < second.pf - second.pa)
})
