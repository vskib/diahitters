import { calendarFile, googleUrl } from '../utils/calendar.js'
import { download } from '../utils/ticket.js'
import { Calendar, FileDown } from './icons.js'

/** Google Calendar takes one event at a time, so it gets the first. The file holds them all. */
export default function AddToCalendar({ events, className = '' }) {
  if (!events.length) return null
  const save = () =>
    download(
      new Blob([calendarFile(events)], { type: 'text/calendar;charset=utf-8' }),
      'diamond-hitters.ics'
    )
  return (
    <section className={className}>
      <h2 className="text-lg font-bold">Add to calendar</h2>
      <div className="mt-3 flex flex-wrap gap-2.5">
        <a
          href={googleUrl(events[0])}
          target="_blank"
          rel="noreferrer"
          className="dh-btn-outline dh-btn-sm flex-1 sm:flex-none whitespace-nowrap"
        >
          <Calendar size={18} /> Google Calendar
        </a>
        <button
          type="button"
          onClick={save}
          className="dh-btn-outline dh-btn-sm flex-1 sm:flex-none whitespace-nowrap"
        >
          <FileDown size={18} /> Apple or Outlook
        </button>
      </div>
      <p className="mt-2.5 text-[13px] leading-[19px] text-muted">
        {events.length > 1 &&
          `Google adds your next match. The Apple or Outlook file has all ${events.length}. `}
        If the schedule changes, your calendar won't update by itself.
      </p>
    </section>
  )
}
