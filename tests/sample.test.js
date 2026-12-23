import test from 'node:test'
import assert from 'node:assert/strict'
import { poolStandings } from '../src/utils/bracket.js'
import { findClashes } from '../src/utils/schedule.js'
import { isWon } from '../src/utils/scoring.js'
import { SAMPLE, sampleAwards, sampleMatches } from '../src/utils/sample.js'
import { STATS } from '../src/utils/stats.js'

test('the sample tournament is complete and follows its own rules', () => {
  const matches = sampleMatches()
  assert.equal(matches.length, 23)
  for (const m of matches) {
    assert.ok(isWon(m.score_a, m.score_b, SAMPLE, m) && m.team_a.team_name && m.team_b.team_name)
    assert.equal(m.winner_id, m.score_a > m.score_b ? m.team_a_id : m.team_b_id)
  }
  assert.deepEqual(findClashes(matches.map(m => ({ ...m, status: 'SCHEDULED' }))), [])
  assert.deepEqual(matches.slice(-3).map(m => [m.round_name, m.status]),
    [['Semifinal', 'FINISHED'], ['Semifinal', 'FINISHED'], ['Final', 'FINISHED']])
})

test('the sample shows the head-to-head rule, a podium and every stat', () => {
  const matches = sampleMatches()
  const [first, second] = poolStandings(matches)[0].rows
  assert.equal(first.wins, second.wins)
  assert.ok(first.pf - first.pa < second.pf - second.pa)
  const { places, leaders } = sampleAwards(matches)
  assert.deepEqual(places.map(p => p.place), [1, 2, 3])
  assert.deepEqual([...new Set(leaders.map(l => l.kind))].sort(), STATS.map(s => s.kind).sort())
})
