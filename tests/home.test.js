import test from 'node:test'
import assert from 'node:assert/strict'
import { homeState, latestResults } from '../src/utils/home.js'

const event = (id, status, more) => ({ id, status, type: 'REGULAR', ...more })
const today = '2027-03-10'
const lead = list => { const { state, featured } = homeState(list, today); return [state, featured?.id] }

test('the home page leads with open, then live, then upcoming tournaments', () => {
  const open = event('open', 'OPEN', { date: '2099-04-01' })
  const live = event('live', 'ONGOING', { date: '2027-03-10' })
  const next = event('next', 'CLOSED', { date: '2027-03-20' })
  const done = event('done', 'COMPLETED', { date: '2027-02-01' })
  assert.deepEqual(lead([done, next, live, open]), ['open', 'open'])
  assert.deepEqual(lead([done, next, live]), ['live', 'live'])
  assert.deepEqual(lead([done, next]), ['next', 'next'])
  assert.deepEqual(lead([done]), ['between', undefined])
  assert.deepEqual(lead([]), ['between', undefined])
})

test('a tournament past its registration deadline is upcoming, not open', () => {
  assert.deepEqual(lead([event('late', 'OPEN', { date: '2027-03-20', registration_closes: '2020-01-01' })]), ['next', 'late'])
})

test('a closed tournament whose dates have passed is not upcoming', () => {
  assert.deepEqual(lead([event('old', 'CLOSED', { date: '2027-03-01', end_date: '2027-03-09' })]), ['between', undefined])
  assert.deepEqual(lead([event('today', 'CLOSED', { date: '2027-03-01', end_date: '2027-03-10' })]), ['next', 'today'])
})

test('the last tournament is the latest by date, and shuffle games never count', () => {
  const list = [event('a', 'COMPLETED', { date: '2027-01-01' }), event('b', 'COMPLETED', { date: '2027-02-01' }),
    event('s', 'COMPLETED', { type: 'SHUFFLE', date: '2027-03-01' }), event('t', 'OPEN', { type: 'SHUFFLE' })]
  assert.equal(homeState(list, today).last.id, 'b')
  assert.equal(homeState(list, today).state, 'between')
})

test('results are finished matches, newest first', () => {
  const m = (id, scheduled_at, more) => ({ id, scheduled_at, status: 'FINISHED', winner_id: 'x', round_name: 'Semifinal', round_order: 1, slot_index: 0, ...more })
  const list = [m('1', '2027-01-01'), m('2', '2027-01-03', { round_name: 'Final' }), m('3', '2027-01-02'), m('4', '2027-01-04', { status: 'LIVE' })]
  assert.deepEqual(latestResults(list).map(r => r.id), ['2', '3', '1'])
  assert.deepEqual(latestResults(list, { final: false, count: 1 }).map(r => r.id), ['3'])
})
