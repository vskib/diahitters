import { Megaphone } from './icons.js'
import { useAnnouncements } from '../lib/useAnnouncements.js'
import { formatDateTime } from '../utils/format.js'

export default function AnnouncementBanner() {
  const { announcements } = useAnnouncements()
  return (
    <div aria-live="polite">
      {announcements.length > 0 && (
        <div className="t-panel">
          <ul aria-label="Announcements" className="bg-gold text-ink divide-y divide-ink/15">
            {announcements.map(a => (
              <li
                key={a.id}
                className="dh-page flex items-start gap-3 py-2.5 text-sm leading-[21px]"
              >
                <Megaphone size={19} aria-hidden="true" className="mt-px shrink-0" />
                <p className="min-w-0 break-words">
                  <b className="font-semibold">{a.message}</b>{' '}
                  <span className="whitespace-nowrap text-[13px]">
                    · Posted {formatDateTime(a.created_at)}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
