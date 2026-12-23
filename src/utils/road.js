const time = m => (m.scheduled_at ? new Date(m.scheduled_at).getTime() : Infinity)
const plays = (m, id) => m.team_a_id === id || m.team_b_id === id

/**
 * One team's day: the match to play next, matches already decided, and what follows a win.
 * path holds the matches the team reaches by winning, with the slot it would fill.
 */
export function teamRoad (matches, teamId) {
  const own = matches.filter(m => plays(m, teamId)).sort((a, b) => time(a) - time(b))
  const toPlay = own.filter(m => m.status !== 'FINISHED')
  const next = toPlay.find(m => m.status === 'LIVE') || toPlay[0] || null
  const played = own.filter(m => m.status === 'FINISHED')

  const path = []
  let from = toPlay.length === 1 ? next : null
  while (from?.next_match_id) {
    const slot = from.next_slot
    from = matches.find(m => m.id === from.next_match_id)
    if (from) path.push({ match: from, slot })
  }
  const last = played.at(-1)
  const champion = played.some(m => m.round_name === 'Final' && m.winner_id === teamId)
  return { next, later: toPlay.filter(m => m !== next), played, path, champion, lost: Boolean(last && !next && last.winner_id !== teamId) }
}

/** The other side of a match, from one team's point of view. */
export const opponentSlot = (m, teamId) => (m.team_a_id === teamId ? 'B' : 'A')

/** "in 25 minutes", for matches in the next 12 hours; '' otherwise. */
export function startsIn (at, now = Date.now()) {
  const minutes = Math.round((new Date(at).getTime() - now) / 60000)
  if (!at || minutes > 720 || minutes < -60) return ''
  if (minutes <= 0) return 'about to start'
  if (minutes < 60) return `in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return `in ${hours} ${hours === 1 ? 'hour' : 'hours'}${rest ? ` ${rest} min` : ''}`
}
