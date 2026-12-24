import { Link } from 'react-router-dom'
import { ArrowRight, Calendar, MapPin } from './icons.js'
import {
  divisionLabel,
  formatWhen,
  hasTeams,
  isAcceptingTeams,
  peso,
  typeLabel
} from '../utils/format.js'
import DivisionPhoto from './DivisionPhoto.jsx'
import { StatusBadge } from './ui.jsx'

export default function TournamentCard({ tournament: t }) {
  const accepting = isAcceptingTeams(t)
  return (
    <article className="dh-card overflow-hidden p-[18px] sm:p-6 flex flex-col">
      {hasTeams(t) && (
        <div className="flex h-[150px] -mx-[18px] -mt-[18px] mb-[18px] sm:-mx-6 sm:-mt-6 sm:mb-5 border-b-4 border-gold">
          {t.divisions.map(d => (
            <div key={d} className="relative flex-1">
              <DivisionPhoto division={d} className="px-1" />
            </div>
          ))}
        </div>
      )}
      <div className="flex items-start justify-between gap-3">
        <h3 className="dh-heading min-w-0 break-words text-[23px]">{t.name}</h3>
        <StatusBadge status={t.status} />
      </div>
      <div className="mt-4 space-y-2 text-sm leading-[22px] text-muted">
        <p className="flex items-center gap-2">
          <Calendar size={18} className="shrink-0 text-royal" /> {formatWhen(t)}
        </p>
        <p className="flex items-center gap-2">
          <MapPin size={18} className="shrink-0 text-royal" /> {t.venue || 'Venue to be announced'}
        </p>
        <p>
          <b className="font-semibold text-ink">{typeLabel(t)}</b>
          {hasTeams(t) && ` · ${t.divisions.map(divisionLabel).join(', ')} · ${t.format}`}
        </p>
      </div>
      <div className="mt-auto pt-3 flex items-center justify-between">
        <span className="text-[19px] font-bold text-royal">{peso(t.registration_fee)}</span>
        <Link
          to={
            hasTeams(t) ? `${accepting ? '/register' : '/brackets'}?tournament=${t.id}` : '/shuffle'
          }
          className="dh-link min-h-[44px] text-[15px]"
        >
          {!hasTeams(t) ? 'Shuffle Game' : accepting ? 'Register' : 'View brackets'}{' '}
          <ArrowRight size={18} />
        </Link>
      </div>
    </article>
  )
}
