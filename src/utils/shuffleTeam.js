export const teamName = i => ['Blue team', 'Gold team'][i] || `Team ${i + 1}`

/** Where a player is in a draw: { team, opponent } as indexes, { sitOut: true }, or null when they aren't in it. */
export function placeInDraw(draw, playerId) {
  if (!draw || !playerId) return null
  const team = draw.teams.findIndex(ids => ids.includes(playerId))
  // Teams are drawn in pairs: 0 plays 1, 2 plays 3 and so on.
  if (team >= 0) return { team, opponent: team % 2 ? team - 1 : team + 1 }
  return draw.sitOut.includes(playerId) ? { sitOut: true } : null
}
