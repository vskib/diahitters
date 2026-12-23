import { Link } from 'react-router-dom'
import { ArrowRight, Calendar, MapPin } from 'lucide-react'
import { divisionLabel, formatWhen, isAcceptingTeams, peso } from '../utils/format.js'
import { StatusBadge } from './ui.jsx'

export default function TournamentCard ({ tournament: t }) {
  const accepting = isAcceptingTeams(t)
  return (
    <article className="dh-card p-[18px] sm:p-6 flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <h3 className="dh-heading min-w-0 break-words text-[23px]">{t.name}</h3>
        <StatusBadge status={t.status} />
      </div>
      <div className="mt-4 space-y-2 text-sm leading-[22px] text-muted">
        <p className="flex items-center gap-2"><Calendar size={18} className="shrink-0 text-royal" /> {formatWhen(t)}</p>
        <p className="flex items-center gap-2"><MapPin size={18} className="shrink-0 text-royal" /> {t.venue || 'Venue to be announced'}</p>
        <p>{t.divisions.map(divisionLabel).join(', ')} · {t.format}</p>
      </div>
      <div className="mt-auto pt-3 flex items-center justify-between">
        <span className="text-[19px] font-bold text-royal">{peso(t.registration_fee)}</span>
        <Link to={`${accepting ? '/register' : '/brackets'}?tournament=${t.id}`} className="dh-link min-h-[44px] text-[15px]">
          {accepting ? 'Register' : 'View brackets'} <ArrowRight size={18} />
        </Link>
      </div>
    </article>
  )
}
