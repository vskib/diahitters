import test from 'node:test'
import assert from 'node:assert/strict'
import { peso } from '../src/utils/format.js'
import { moneyCsv, moneyTotals, refundable } from '../src/utils/money.js'
import { suggestLinks, teamRecord } from '../src/utils/history.js'

const event = { id: 't', registration_fee: 900 }
const teams = [
  { id: 'a', team_name: '=HYPERLINK("x")', division: 'Mens', fee_amount: 500.1 },
  { id: 'b', team_name: 'Peña, Jr', division: 'Mens' }
]
const entries = [
  { kind: 'REFUND', amount: '100.10', note: 'Injury', team_id: 'a', spent_on: '2027-01-02' },
  { kind: 'EXPENSE', amount: 50.2, note: '-5 balls', spent_on: '2027-01-01' }
]

test('money adds up to the centavo, with the saved fee before the current one', () => {
  assert.deepEqual(moneyTotals(teams, entries, event), {
    fees: 1400.1,
    refunds: 100.1,
    expenses: 50.2,
    left: 1249.8
  })
  assert.deepEqual(
    [refundable(teams[0], entries, event), refundable(teams[1], entries, event)],
    [400, 900]
  )
})

test('pesos show centavos only when there are any', () => {
  assert.deepEqual([peso(1500), peso('500.50'), peso(null)], ['₱1,500', '₱500.50', '₱0'])
})

test('the download keeps amounts as numbers and text as text', () => {
  const csv = moneyCsv(event, teams, entries)
  assert.ok(csv.startsWith('\uFEFFDate,Type'))
  assert.ok(csv.includes(`"'=HYPERLINK(""x"")",500.1\r\n`))
  assert.ok(csv.includes('"Peña, Jr",900\r\n'))
  assert.ok(csv.includes("2027-01-01,Expense,'-5 balls,,-50.2\r\n"))
})

const reg = (id, tournament_id, team_name, contact_number, more) => ({
  id,
  tournament_id,
  team_name,
  contact_number,
  division: 'Mens',
  ...more
})

test('suggests the same number or name in another event, and nothing else', () => {
  const list = [
    reg('1', 't1', 'Aces', '0917 111 2222'),
    reg('2', 't2', 'New Aces', '+63 917 111 2222'),
    reg('3', 't1', 'Smash', '1'),
    reg('4', 't2', ' smash ', '2'),
    reg('5', 't1', 'Second', '0917 111 2222'), // same captain, same event as 1
    reg('6', 't2', 'Smash', '2', { division: 'Womens' })
  ]
  const pairs = s => s.map(({ a, b }) => a.id + b.id).sort()
  assert.deepEqual(pairs(suggestLinks(list)), ['12', '25', '34'])
  assert.deepEqual(pairs(suggestLinks(list, [{ team_a: '1', team_b: '2' }])), ['25', '34'])
  const linked = list.map(t => (['1', '2'].includes(t.id) ? { ...t, history_id: 'h' } : t))
  assert.deepEqual(pairs(suggestLinks(linked)), ['34']) // 5 played against 1's own event
})

test('a record joins events, titles and head-to-head across name changes', () => {
  const all = [
    reg('1', 't1', 'Aces', '', { history_id: 'h' }),
    reg('2', 't2', 'New Aces', '', { history_id: 'h' }),
    reg('x1', 't1', 'Foes', '', { history_id: 'f' }),
    reg('x2', 't2', 'Foes 2', '', { history_id: 'f' })
  ]
  const match = (a, b, winner_id, round_name) => ({
    team_a_id: a,
    team_b_id: b,
    winner_id,
    round_name,
    status: 'FINISHED'
  })
  const r = teamRecord(
    all.slice(0, 2),
    [
      match('1', 'x1', '1', 'Final'),
      match('x2', '2', 'x2', 'Final'),
      match('1', 'gone', '1', 'Semifinal'),
      { ...match('2', 'x2', null, 'Pool A'), status: 'LIVE' }
    ],
    all,
    [
      { id: 't1', date: '2026-01-01' },
      { id: 't2', date: '2027-01-01' }
    ]
  )
  assert.deepEqual([r.name, r.wins, r.losses, r.titles, r.runnerUp], ['New Aces', 2, 1, 1, 1])
  assert.deepEqual(r.opponents, [{ key: 'f', wins: 1, losses: 1, name: 'Foes 2' }])
  assert.deepEqual(
    r.events.map(e => [e.team.id, e.title, e.played.length]),
    [
      ['2', 'Runner-up', 1],
      ['1', 'Champion', 2]
    ]
  )
})
