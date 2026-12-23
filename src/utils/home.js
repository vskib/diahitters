import { hasTeams, isAcceptingTeams, manilaToday } from './format.js'

const byDate = (a, b) => (a.date || '9999').localeCompare(b.date || '9999')

/**
 * What the home page leads with. state is 'open' (taking teams), 'live' (being played), 'next' (coming up, but not
 * taking teams) or 'between' (none of these). last is the latest finished tournament, or null.
 */
export function homeState (tournaments, today = manilaToday()) {
  const events = tournaments.filter(hasTeams).sort(byDate)
  const open = events.filter(isAcceptingTeams)
  const live = events.filter(t => t.status === 'ONGOING')
  const next = events.filter(t => ['OPEN', 'CLOSED'].includes(t.status) && !isAcceptingTeams(t) &&
    (!t.date || (t.end_date || t.date) >= today))
  const last = events.filter(t => t.status === 'COMPLETED')
    .sort((a, b) => (b.end_date || b.date || '').localeCompare(a.end_date || a.date || ''))[0] || null
  const [state, shown] = open.length ? ['open', open]
    : live.length ? ['live', live.slice(0, 1)]
      : next.length ? ['next', next.slice(0, 1)] : ['between', []]
  return { state, shown, featured: shown[0] || null, live: live[0] || null, last }
}

/** The newest finished matches first, leaving out the final when it is shown somewhere else. */
export const latestResults = (matches, { final = true, count = 6 } = {}) => matches
  .filter(m => m.status === 'FINISHED' && m.winner_id && (final || m.round_name !== 'Final'))
  .sort((a, b) => (b.scheduled_at || '').localeCompare(a.scheduled_at || '') || b.round_order - a.round_order || a.slot_index - b.slot_index)
  .slice(0, count)
