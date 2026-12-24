import { divisionLabel, hasTeams } from './format.js'

/** A shuffle player's registration in the shape of a team's, so payments and reports treat both alike. */
export const playerAsTeam = r => ({
  ...r,
  shuffle: true,
  team_name: r.player_name,
  division: 'Shuffle Game'
})

/** What a team paid. Before 17_money.sql has been run, the tournament's current fee is all there is. */
export const feePaid = (team, tournament) =>
  Number(team.fee_amount ?? tournament?.registration_fee ?? 0)

const cents = n => Math.round(Number(n) * 100)
const sum = list => list.reduce((total, n) => total + cents(n), 0)

/** teams are the approved ones. */
export function moneyTotals(teams, entries, tournament) {
  const fees = sum(teams.map(t => feePaid(t, tournament)))
  const refunds = sum(entries.filter(e => e.kind === 'REFUND').map(e => e.amount))
  const expenses = sum(entries.filter(e => e.kind === 'EXPENSE').map(e => e.amount))
  return {
    fees: fees / 100,
    refunds: refunds / 100,
    expenses: expenses / 100,
    left: (fees - refunds - expenses) / 100
  }
}

export const refundable = (team, entries, tournament) =>
  (cents(feePaid(team, tournament)) -
    sum(entries.filter(e => e.kind === 'REFUND' && e.team_id === team.id).map(e => e.amount))) /
  100

/** Text cells that look like a formula get an apostrophe, so a spreadsheet shows them instead of running them. */
function cell(value) {
  if (typeof value === 'number') return String(value)
  const text = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/** Money coming in is positive and money going out is negative. Starts with a mark that makes Excel read ₱ and ñ correctly. */
export function moneyCsv(tournament, teams, entries) {
  const totals = moneyTotals(teams, entries, tournament)
  const rows = [
    ['Date', 'Type', 'Details', hasTeams(tournament) ? 'Team' : 'Player', 'Amount (PHP)'],
    ...teams.map(t => [
      '',
      'Registration fee',
      divisionLabel(t.division),
      t.team_name,
      feePaid(t, tournament)
    ]),
    ...entries.map(e => [
      e.spent_on,
      e.kind === 'REFUND' ? 'Refund' : 'Expense',
      e.note,
      teams.find(t => t.id === e.team_id)?.team_name || '',
      -Number(e.amount)
    ]),
    [],
    ['', 'Total fees', '', '', totals.fees],
    ['', 'Total refunds', '', '', -totals.refunds],
    ['', 'Total expenses', '', '', -totals.expenses],
    ['', 'Left', '', '', totals.left]
  ]
  return '\uFEFF' + rows.map(r => r.map(cell).join(',')).join('\r\n') + '\r\n'
}
