import test from 'node:test'
import assert from 'node:assert/strict'
import { currentShuffle, isAcceptingPlayers, isAcceptingTeams } from '../src/utils/format.js'
import { moneyCsv, moneyTotals, playerAsTeam, refundable } from '../src/utils/money.js'

const game = { id: 'g', type: 'SHUFFLE', status: 'OPEN', registration_fee: 150 }

test('shuffle games take players, never teams', () => {
  assert.equal(isAcceptingPlayers(game), true)
  assert.equal(isAcceptingTeams(game), false)
  assert.equal(isAcceptingPlayers({ ...game, registration_closes: '2020-01-01' }), false)
  assert.equal(isAcceptingPlayers({ ...game, type: 'ODL' }), false)
})

test('the game being played comes before one that is open', () => {
  const played = { ...game, id: 'p', status: 'ONGOING' }
  const old = { ...game, id: 'o', status: 'COMPLETED' }
  assert.equal(currentShuffle([old, game, played]).id, 'p')
  assert.equal(currentShuffle([old, game]).id, 'g')
  assert.equal(currentShuffle([{ type: 'ODL', status: 'OPEN' }, old]).id, 'o')
  assert.equal(currentShuffle([]), undefined)
})

test('the money report counts shuffle players and their refunds', () => {
  const players = ['Ana', 'Ben'].map((player_name, i) =>
    playerAsTeam({ id: `r${i}`, player_name, fee_amount: '150.00' })
  )
  const refunds = [
    { kind: 'REFUND', amount: '50', team_id: 'r0', note: 'Hurt', spent_on: '2027-01-02' }
  ]
  assert.deepEqual(moneyTotals(players, refunds, game), {
    fees: 300,
    refunds: 50,
    expenses: 0,
    left: 250
  })
  assert.equal(refundable(players[0], refunds, game), 100)
  const csv = moneyCsv(game, players, refunds)
  assert.match(csv, /Details,Player,Amount/)
  assert.match(csv, /Registration fee,Shuffle Game,Ana,150/)
  assert.match(csv, /Refund,Hurt,Ana,-50/)
})
