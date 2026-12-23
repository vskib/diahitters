/** Linked registrations share a key. A registration without links is its own team. */
export const historyKey = t => t.history_id || t.id

const nameKey = name => name.trim().toLowerCase().replace(/\s+/g, ' ')
// The same rule as phone_key() in 11_payment_fix.sql: 0917… and +63917… are one number.
const phoneKey = phone => (phone || '').replace(/\D/g, '').slice(-10)
const pairKey = (a, b) => [a, b].sort().join()

/** Teams grouped by historyKey. */
export function groupTeams (teams) {
  const groups = new Map()
  for (const t of teams) groups.set(historyKey(t), [...(groups.get(historyKey(t)) || []), t])
  return groups
}

/**
 * Pairs of registrations that look like one team: same division, other tournament, and the same captain's
 * number or team name. dismissed holds the pairs an admin has turned down.
 */
export function suggestLinks (teams, dismissed = []) {
  const groups = groupTeams(teams)
  const byId = new Map(teams.map(t => [t.id, t]))
  const done = new Set(dismissed.filter(d => byId.has(d.team_a) && byId.has(d.team_b))
    .map(d => pairKey(historyKey(byId.get(d.team_a)), historyKey(byId.get(d.team_b)))))
  const alike = new Map()
  for (const t of teams) {
    const phone = phoneKey(t.contact_number)
    for (const key of [phone.length >= 7 && `phone ${phone}`, `name ${nameKey(t.team_name)}`]) {
      if (key) alike.set(t.division + key, [...(alike.get(t.division + key) || []), t])
    }
  }
  const found = []
  for (const list of alike.values()) {
    for (const [i, a] of list.entries()) {
      for (const b of list.slice(i + 1)) {
        const [ka, kb] = [historyKey(a), historyKey(b)]
        const pair = pairKey(ka, kb)
        if (ka === kb || done.has(pair)) continue
        done.add(pair)
        // One tournament can't hold the same team twice.
        const events = groups.get(ka).map(t => t.tournament_id)
        if (groups.get(kb).some(t => events.includes(t.tournament_id))) continue
        found.push({
          a, b,
          samePhone: phoneKey(a.contact_number).length >= 7 && phoneKey(a.contact_number) === phoneKey(b.contact_number),
          sameName: nameKey(a.team_name) === nameKey(b.team_name)
        })
      }
    }
  }
  return found
}

const byDate = (a, b) => (b.tournament?.date || '').localeCompare(a.tournament?.date || '')

/** The registrations of one team, newest event first, each with its tournament. */
export const teamEvents = (group, tournaments) => group
  .map(team => ({ team, tournament: tournaments.find(t => t.id === team.tournament_id) })).sort(byDate)

/** Wins, titles, results per event and head-to-head of one team. matches may hold other teams' matches too. */
export function teamRecord (group, matches, teams, tournaments) {
  const byId = new Map(teams.map(t => [t.id, t]))
  const opponents = new Map()
  const totals = { wins: 0, losses: 0, titles: 0, runnerUp: 0 }
  const events = teamEvents(group, tournaments).map(({ team, tournament }) => {
    const played = matches.filter(m => m.status === 'FINISHED' && m.winner_id && [m.team_a_id, m.team_b_id].includes(team.id))
      .sort((a, b) => (b.scheduled_at || '').localeCompare(a.scheduled_at || ''))
    for (const m of played) {
      const won = m.winner_id === team.id
      totals[won ? 'wins' : 'losses']++
      const other = byId.get(m.team_a_id === team.id ? m.team_b_id : m.team_a_id)
      if (!other) continue
      const key = historyKey(other)
      const row = opponents.get(key) || { key, wins: 0, losses: 0 }
      row[won ? 'wins' : 'losses']++
      opponents.set(key, row)
    }
    const final = played.find(m => m.round_name === 'Final')
    const title = final && (final.winner_id === team.id ? 'Champion' : 'Runner-up')
    if (title) totals[title === 'Champion' ? 'titles' : 'runnerUp']++
    return { team, tournament, played, title }
  })
  const groups = groupTeams(teams)
  return {
    ...totals, events, name: events[0]?.team.team_name,
    opponents: [...opponents.values()].map(o => ({ ...o, name: teamEvents(groups.get(o.key), tournaments)[0].team.team_name }))
      .sort((a, b) => (b.wins + b.losses) - (a.wins + a.losses) || a.name.localeCompare(b.name))
  }
}
