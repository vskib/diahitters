/** Roster size: the least any team needs, and the most the database accepts. */
export const MIN_PLAYERS = 6
export const MAX_PLAYERS = 20
export const playerLimit = t => t.max_players_per_team ?? MAX_PLAYERS

export const POSITIONS = ['Setter', 'Outside', 'Middle', 'Opposite', 'Libero']
export const TOURNAMENT_TYPES = [
  { value: 'REGULAR', label: 'Regular Tournament', help: 'Teams register and play a bracket, over one or more days.' },
  { value: 'ODL', label: 'ODL', help: 'One Day League: teams register and play everything in a single day. New ones start with first to 25, win by 2; you can change it under Rules.' },
  { value: 'SHUFFLE', label: 'Shuffle Game', help: 'No teams or bracket. Players can check in on the Shuffle Game page while the status is OPEN.' }
]
export const typeLabel = t => TOURNAMENT_TYPES.find(x => x.value === (t.type || 'REGULAR')).label
/** Shuffle events have no teams, so they are left out wherever teams or brackets are chosen. */
export const hasTeams = t => t.type !== 'SHUFFLE'

/** The shuffle event players can check in to now, if the organizers have opened one. */
export const openShuffle = tournaments => tournaments.find(t => !hasTeams(t) && t.status === 'OPEN')

export const DIVISIONS = ['Mens', 'Womens', 'Mixed']

export const divisionLabel = d => ({ Mens: "Men's", Womens: "Women's" }[d] || d)

/** "₱1,500", or "₱1,500.50" when there are centavos. */
export const peso = n => '₱' + Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: Number(n || 0) % 1 ? 2 : 0, maximumFractionDigits: 2 })

// A bare date is parsed as UTC, which can show the day before; pin it to local time.
const parseDay = d => new Date(d + 'T00:00')

export const formatDate = d => d
  ? parseDay(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
  : 'To be announced'

/** "February 20–21, 2027" when a tournament runs over several days. */
export function formatDates ({ date, end_date: end }) {
  if (!date || !end || end === date) return formatDate(date)
  if (date.slice(0, 7) !== end.slice(0, 7)) return `${formatDate(date)} – ${formatDate(end)}`
  const month = parseDay(date).toLocaleDateString('en-US', { month: 'long' })
  return `${month} ${parseDay(date).getDate()}–${parseDay(end).getDate()}, ${date.slice(0, 4)}`
}

/** The dates, plus the start time when there is one: "February 20–21, 2027 · 8:00 AM". */
export function formatWhen (t) {
  if (!t.date || !t.start_time) return formatDates(t)
  const time = new Date(`2000-01-01T${t.start_time}`).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  return `${formatDates(t)} · ${time}`
}

const inManila = (d, options) => new Date(d).toLocaleString('en-US', { timeZone: 'Asia/Manila', ...options })

export const formatTime = d => d ? inManila(d, { hour: 'numeric', minute: '2-digit' }) : 'Time TBA'

export const formatDateTime = d =>
  inManila(d, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

export const manilaDay = d => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' })

/** Philippine time as a datetime-local field needs it: "2027-02-20T08:00". */
export const manilaInput = d => d
  ? `${manilaDay(d)}T${new Date(d).toLocaleTimeString('en-GB', { timeZone: 'Asia/Manila', hour: '2-digit', minute: '2-digit' })}`
  : ''

export const manilaToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' })

export const isAcceptingTeams = t =>
  hasTeams(t) && t.status === 'OPEN' && (!t.registration_closes || t.registration_closes >= manilaToday())

/** Splits a name over two lines: "Diamond Open" / "Manila 2027". */
export const splitTitle = name => {
  const words = name.trim().split(/\s+/)
  const cut = Math.ceil(words.length / 2)
  return [words.slice(0, cut).join(' '), words.slice(cut).join(' ')]
}
