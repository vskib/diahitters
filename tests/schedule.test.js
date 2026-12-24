import test from 'node:test'
import assert from 'node:assert/strict'
import { createBracket } from '../src/utils/bracket.js'
import { bookings, findClashes, placeMatches } from '../src/utils/schedule.js'

const start = '2027-02-20T08:00:00+08:00'
const timing = { start, courts: 2, minutes: 90 }
const teams = (n, p) => Array.from({ length: n }, (_, i) => `${p}${i}`)
const at = hhmm => new Date(`2027-02-20T${hhmm}:00+08:00`).toISOString()
const saved = rows => rows.map(r => ({ ...r, status: 'SCHEDULED' }))

test('fills courts in order when nothing else is booked', () => {
  const rows = placeMatches(
    [1, 1, 1, 2].map((round_order, i) => ({ id: i, round_order })),
    timing
  )
  assert.deepEqual(
    rows.map(r => [r.court_number, r.scheduled_at]),
    [
      [1, at('08:00')],
      [2, at('08:00')],
      [1, at('09:30')],
      [1, at('11:00')]
    ]
  )
  assert.ok(rows.every(r => r.duration_minutes === 90))
})

test('a second division never shares a court with the first', () => {
  for (const format of ['Single Elimination', 'Double Elimination', 'Round Robin + Knockout']) {
    const mens = saved(createBracket(format, teams(7, 'm'), timing))
    const womens = saved(
      createBracket(format, teams(9, 'w'), { ...timing, minutes: 45, booked: bookings(mens) })
    )
    assert.deepEqual(findClashes([...mens, ...womens]), [])
  }
})

test('without the booked courts the same two divisions do clash', () => {
  const mens = saved(createBracket('Single Elimination', teams(4, 'm'), timing))
  const womens = saved(createBracket('Single Elimination', teams(4, 'w'), timing))
  assert.ok(findClashes([...mens, ...womens]).length > 0)
})

test('a round starts only when the round before it is over', () => {
  const mens = saved(createBracket('Single Elimination', teams(8, 'm'), timing))
  const rows = createBracket('Single Elimination', teams(8, 'w'), {
    ...timing,
    booked: bookings(mens)
  })
  const byId = new Map(rows.map(r => [r.id, r]))
  for (const r of rows.filter(r => r.next_match_id)) {
    assert.ok(
      new Date(byId.get(r.next_match_id).scheduled_at) >=
        new Date(r.scheduled_at).getTime() + 90 * 60000
    )
  }
})

test('finished and unscheduled matches book nothing', () => {
  const m = { id: 1, court_number: 1, scheduled_at: at('08:00'), duration_minutes: 90 }
  assert.deepEqual(
    bookings([
      { ...m, status: 'FINISHED' },
      { ...m, scheduled_at: null, status: 'SCHEDULED' }
    ]),
    []
  )
  assert.deepEqual(
    findClashes([
      { ...m, status: 'FINISHED' },
      { ...m, id: 2, status: 'LIVE' }
    ]),
    []
  )
})
