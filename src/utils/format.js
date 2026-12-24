/** Roster size: the least any team needs, and the most the database accepts. */
export const MIN_PLAYERS = 6
export const MAX_PLAYERS = 20
export const playerLimit = t => t.max_players_per_team ?? MAX_PLAYERS

export const POSITIONS = ['Setter', 'Outside', 'Middle', 'Opposite', 'Libero']
export const TOURNAMENT_TYPES = [
  {
    value: 'REGULAR',
    label: 'Regular Tournament',
    help: 'Teams register and play a bracket, over one or more days.'
  },
  {
    value: 'ODL',
    label: 'ODL',
    help: 'One Day League: teams register and play everything in a single day. New ones start with first to 25, win by 2; you can change it under Rules.'
  },
  {
    value: 'SHUFFLE',
    label: 'Shuffle Game',
    help: 'No teams or bracket. Players register and pay one by one while the status is OPEN.'
  }
]
export const typeLabel = t => TOURNAMENT_TYPES.find(x => x.value === (t.type || 'REGULAR')).label
/** Shuffle events have no teams, so they are left out wherever teams or brackets are chosen. */
export const hasTeams = t => t.type !== 'SHUFFLE'

/** The shuffle game being played, else the one taking players, else the newest. */
export function currentShuffle(tournaments) {
  const games = tournaments.filter(t => !hasTeams(t))
  return games.find(t => t.status === 'ONGOING') || games.find(t => t.status === 'OPEN') || games[0]
}

export const DIVISIONS = ['Mens', 'Womens', 'Mixed']

export const divisionLabel = d => ({ Mens: "Men's", Womens: "Women's" })[d] || d

export const peso = n =>
  '₱' +
  Number(n || 0).toLocaleString('en-PH', {
    minimumFractionDigits: Number(n || 0) % 1 ? 2 : 0,
    maximumFractionDigits: 2
  })

// A bare date is parsed as UTC, which can show the day before; pin it to local time.
const parseDay = d => new Date(d + 'T00:00')

export const formatDate = d =>
  d
    ? parseDay(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    : 'To be announced'

export function formatDates({ date, end_date: end }) {
  if (!date || !end || end === date) return formatDate(date)
  if (date.slice(0, 7) !== end.slice(0, 7)) return `${formatDate(date)} – ${formatDate(end)}`
  const month = parseDay(date).toLocaleDateString('en-US', { month: 'long' })
  return `${month} ${parseDay(date).getDate()}–${parseDay(end).getDate()}, ${date.slice(0, 4)}`
}

export function formatWhen(t) {
  if (!t.date || !t.start_time) return formatDates(t)
  const time = new Date(`2000-01-01T${t.start_time}`).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit'
  })
  return `${formatDates(t)} · ${time}`
}

const inManila = (d, options) =>
  new Date(d).toLocaleString('en-US', { timeZone: 'Asia/Manila', ...options })

export const formatTime = d =>
  d ? inManila(d, { hour: 'numeric', minute: '2-digit' }) : 'Time TBA'

export const formatDateTime = d =>
  inManila(d, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

export const manilaDay = d => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' })

export const manilaInput = d =>
  d
    ? `${manilaDay(d)}T${new Date(d).toLocaleTimeString('en-GB', { timeZone: 'Asia/Manila', hour: '2-digit', minute: '2-digit' })}`
    : ''

export const manilaToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' })

/** The last day to register. Same rule as 23_registration_deadline.sql: the tournament's date when none is set. */
export const lastDayToRegister = t => t.registration_closes || t.date

export const isAccepting = t =>
  t.status === 'OPEN' && (!lastDayToRegister(t) || lastDayToRegister(t) >= manilaToday())

/** An OPEN tournament reads CLOSED once its last day to register is over. */
export const shownStatus = t => (t.status === 'OPEN' && !isAccepting(t) ? 'CLOSED' : t.status)
export const isAcceptingTeams = t => hasTeams(t) && isAccepting(t)
export const isAcceptingPlayers = t => !hasTeams(t) && isAccepting(t)

export const splitTitle = name => {
  const words = name.trim().split(/\s+/)
  const cut = Math.ceil(words.length / 2)
  return [words.slice(0, cut).join(' '), words.slice(cut).join(' ')]
}
