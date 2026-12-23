const DEFAULT_MINUTES = 90 // for matches saved before their length was
const MINUTE = 60000

const slotOf = m => {
  const start = new Date(m.scheduled_at).getTime()
  return { court: m.court_number, start, end: start + (m.duration_minutes || DEFAULT_MINUTES) * MINUTE }
}
const holdsCourt = m => m.status !== 'FINISHED' && Boolean(m.court_number && m.scheduled_at)
const overlaps = (a, b) => a.court === b.court && a.start < b.end && b.start < a.end

/** When each court is taken by matches still to be played. */
export const bookings = matches => matches.filter(holdsCourt).map(slotOf)

/** Gives each match the earliest free court. A round starts once the previous one is over. */
export function placeMatches (rows, { start, courts, minutes, booked = [] }) {
  const length = minutes * MINUTE
  const taken = [...booked]
  let roundStart = new Date(start).getTime()

  // A court comes free at the start of the round or when one of its bookings ends.
  const firstFree = court => Math.min(...[roundStart, ...taken.filter(b => b.court === court && b.end > roundStart).map(b => b.end)]
    .filter(time => !taken.some(b => overlaps(b, { court, start: time, end: time + length }))))

  const orders = [...new Set(rows.map(r => r.round_order))].sort((a, b) => a - b)
  for (const order of orders) {
    let roundEnd = roundStart
    for (const row of rows.filter(r => r.round_order === order)) {
      let best = { time: Infinity }
      for (let court = 1; court <= courts; court++) {
        const time = firstFree(court)
        if (time < best.time) best = { court, time }
      }
      const slot = { court: best.court, start: best.time, end: best.time + length }
      taken.push(slot)
      row.court_number = slot.court
      row.scheduled_at = new Date(slot.start).toISOString()
      row.duration_minutes = minutes
      roundEnd = Math.max(roundEnd, slot.end)
    }
    roundStart = roundEnd
  }
  return rows
}

/** Pairs of unfinished matches that need the same court at the same time. */
export function findClashes (matches) {
  const list = matches.filter(holdsCourt)
  return list.flatMap((a, i) => list.slice(i + 1).filter(b => overlaps(slotOf(a), slotOf(b))).map(b => [a, b]))
}
