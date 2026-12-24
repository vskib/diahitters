const sides = m => [
  { id: m.team_a_id, name: m.team_a?.team_name },
  { id: m.team_b_id, name: m.team_b?.team_name }
]
const winnerOf = m => sides(m).find(s => s.id === m.winner_id)
const loserOf = m => sides(m).find(s => s.id !== m.winner_id)
const isDecided = m => m.status === 'FINISHED' && Boolean(m.winner_id)

/**
 * Final places of one division, or null until its final is finished.
 * Third place goes to whoever lost the match before the final. Without a third-place
 * match that is both losing semifinalists, so they share it.
 */
export function podium(matches) {
  const final = matches.find(m => m.round_name === 'Final')
  if (!final || !isDecided(final)) return null
  const third = matches
    .filter(m => m.next_match_id === final.id && !m.loser_next_match_id && isDecided(m))
    .map(loserOf)
  return [
    { place: 1, label: 'Champion', teams: [winnerOf(final)] },
    { place: 2, label: 'Runner-up', teams: [loserOf(final)] },
    { place: 3, label: 'Third place', teams: third }
  ]
    .map(p => ({ ...p, teams: p.teams.filter(t => t?.name) }))
    .filter(p => p.teams.length)
}
