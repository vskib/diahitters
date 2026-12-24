import { matchCode } from './bracket.js'
import { divisionLabel } from './format.js'

const MINUTE = 60000
const DAY = 86400000
const stamp = at => new Date(at).toISOString().replace(/[-:]|\.\d+/g, '')
const plainDay = day => day.replaceAll('-', '')
const dayAfter = day => new Date(Date.parse(day) + DAY).toISOString().slice(0, 10)

/** One match as a calendar event. `team` and `opponent` are names. */
export function matchEvent(m, { team, opponent, tournament }) {
  const start = new Date(m.scheduled_at).getTime()
  return {
    id: m.id,
    title: `${team} vs ${opponent}`,
    start,
    end: start + (m.duration_minutes || 60) * MINUTE,
    location: tournament?.venue || '',
    details: [
      `${divisionLabel(m.division)} ${matchCode(m)}`,
      m.court_number && `Court ${m.court_number}`,
      tournament?.name,
      'Times can change on the day. Check the My Team page.'
    ]
      .filter(Boolean)
      .join('\n')
  }
}

/** The tournament itself: four hours from its start time, or whole days when it has none or lasts several. */
export function dayEvent(t) {
  const { id, name: title, date, end_date: last, start_time: time } = t
  const event = { id, title, location: t.venue || '', details: 'Bring your ticket to check in.' }
  if (time && (!last || last === date)) {
    const start = Date.parse(`${date}T${time.slice(0, 5)}:00+08:00`)
    return { ...event, start, end: start + 240 * MINUTE }
  }
  return { ...event, start: date, end: dayAfter(last || date), allDay: true }
}

export function googleUrl(e) {
  const dates = e.allDay ? [plainDay(e.start), plainDay(e.end)] : [stamp(e.start), stamp(e.end)]
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: 'TEMPLATE',
    text: e.title,
    dates: dates.join('/'),
    location: e.location,
    details: e.details
  })}`
}

const escape = text => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')

/** Lines may be 75 bytes long at most. Longer ones go on after a line break and a space. */
function fold(line) {
  const size = text => new TextEncoder().encode(text).length
  const lines = ['']
  for (const letter of line) {
    if (size(lines.at(-1) + letter) > 75) lines.push(' ')
    lines[lines.length - 1] += letter
  }
  return lines.join('\r\n')
}

/** A calendar file. The ids stay the same, so adding it again updates the events instead of repeating them. */
export function calendarFile(events, now = Date.now()) {
  const lines = events.flatMap(e => [
    'BEGIN:VEVENT',
    `UID:${e.id}@diamond-hitters`,
    `DTSTAMP:${stamp(now)}`,
    `SEQUENCE:${Math.floor(now / 1000)}`,
    ...(e.allDay
      ? [`DTSTART;VALUE=DATE:${plainDay(e.start)}`, `DTEND;VALUE=DATE:${plainDay(e.end)}`]
      : [`DTSTART:${stamp(e.start)}`, `DTEND:${stamp(e.end)}`]),
    `SUMMARY:${escape(e.title)}`,
    ...(e.location ? [`LOCATION:${escape(e.location)}`] : []),
    `DESCRIPTION:${escape(e.details)}`,
    ...(e.allDay
      ? []
      : [
          'BEGIN:VALARM',
          'ACTION:DISPLAY',
          `DESCRIPTION:${escape(e.title)}`,
          'TRIGGER:-PT30M',
          'END:VALARM'
        ]),
    'END:VEVENT'
  ])
  return (
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Diamond Hitters//Schedule//EN',
      ...lines,
      'END:VCALENDAR'
    ]
      .map(fold)
      .join('\r\n') + '\r\n'
  )
}
