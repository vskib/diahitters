import test from 'node:test'
import assert from 'node:assert/strict'
import { copyTournament, tournamentRow, withType } from '../src/utils/tournament.js'
import { championCard, matchCard } from '../src/utils/resultCard.js'

const old = {
  id: 'x',
  created_at: 'then',
  name: 'Open',
  type: 'REGULAR',
  date: '2026-01-01',
  end_date: '2026-01-02',
  registration_closes: '2025-12-20',
  start_time: '08:00:00',
  venue: 'Gym',
  status: 'COMPLETED',
  divisions: ['Mens'],
  max_teams_per_division: 8,
  max_players_per_team: 12,
  registration_fee: 1500,
  format: 'Single Elimination',
  points_to_win: 21,
  win_by_two: true,
  best_of: 3,
  third_set_points: 15,
  rules: ['No shoes']
}
const formOf = t => ({
  ...t,
  date: '2027-01-01',
  end_date: '',
  registration_closes: '',
  start_time: '08:00',
  points_to_win: '21',
  rules: t.rules.map(text => ({ text }))
})

test('a copy keeps settings and rules, and starts open without dates', () => {
  const copy = copyTournament(old)
  assert.deepEqual(
    [
      copy.id,
      copy.created_at,
      copy.date,
      copy.end_date,
      copy.registration_closes,
      copy.status,
      copy.name
    ],
    [undefined, undefined, null, null, null, 'OPEN', 'Open (copy)']
  )
  assert.equal(copyTournament({ ...old, name: 'x'.repeat(80) }).name.length, 80)
})

test('saving a copy sends every copied limit and rule', () => {
  const { id: _i, created_at: _c, ...form } = formOf(copyTournament(old))
  const row = tournamentRow(form, copyTournament(old))
  assert.deepEqual(
    [
      row.max_players_per_team,
      row.max_teams_per_division,
      row.best_of,
      row.points_to_win,
      row.rules,
      row.end_date
    ],
    [12, 8, 3, 21, ['No shoes'], null]
  )
})

test('editing leaves out an unchanged player limit, as before', () => {
  assert.equal('max_players_per_team' in tournamentRow(formOf(old), old), false)
  assert.equal(
    tournamentRow({ ...formOf(old), max_players_per_team: '10' }, old).max_players_per_team,
    10
  )
})

test('a new ODL starts at 25 points, win by 2, without replacing a chosen limit', () => {
  const form = { type: 'REGULAR', points_to_win: '', win_by_two: false }
  const odl = withType(form, 'ODL', false)
  assert.deepEqual(odl, { type: 'ODL', points_to_win: '25', win_by_two: true })
  assert.equal(withType(odl, 'REGULAR', false).points_to_win, '')
  assert.deepEqual(withType({ ...form, points_to_win: '21' }, 'ODL', false), {
    type: 'ODL',
    points_to_win: '21',
    win_by_two: false
  })
  assert.equal(withType(form, 'ODL', true).points_to_win, '')
})

test('result pictures put the winner first and turn set scores around', () => {
  const m = {
    division: 'Mens',
    round_name: 'Final',
    status: 'FINISHED',
    team_a_id: 'a',
    team_b_id: 'b',
    team_a: { team_name: 'Aces' },
    team_b: { team_name: 'Blocks' },
    winner_id: 'b',
    score_a: 0,
    score_b: 0,
    sets_a: 1,
    sets_b: 2,
    set_scores: [
      [25, 20],
      [18, 25],
      [13, 15]
    ]
  }
  const card = matchCard(m, old)
  assert.deepEqual(
    card.sides.map(s => [s.name, s.score]),
    [
      ['Blocks', 2],
      ['Aces', 1]
    ]
  )
  assert.equal(card.note, '20–25, 25–18, 15–13')
  assert.equal(card.text, 'Blocks beat Aces 2–1. Open')
  const forfeit = matchCard({ ...m, by_forfeit: true, sets_a: 0, sets_b: 0, set_scores: [] }, old)
  assert.deepEqual(
    [forfeit.note, forfeit.text],
    ['Won by forfeit', 'Blocks beat Aces by forfeit. Open']
  )
  assert.equal(championCard('Aces', 'Mens', old).text, "Aces are the Men's champions of Open!")
})
