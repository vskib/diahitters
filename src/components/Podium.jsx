import { Medal, Trophy } from './icons.js'

const LOOK = {
  1: 'bg-gold text-ink',
  2: 'bg-[#DCE5F0] text-ink',
  3: 'bg-[#F4D4B3] text-ink'
}

export default function Podium({ places }) {
  return (
    <ol className="grid md:grid-cols-3 gap-3 sm:gap-4">
      {places.map(({ place, label, teams }) => (
        <li key={place} className="dh-card overflow-hidden">
          <p
            className={`flex items-center gap-2.5 px-4 sm:px-5 py-3 text-sm font-bold ${LOOK[place]}`}
          >
            {place === 1 ? <Trophy size={20} /> : <Medal size={20} />} {label}
          </p>
          <div className="px-4 sm:px-5 py-4 space-y-1">
            {teams.map(t => (
              <p key={t.id} className="text-lg leading-[26px] font-bold break-words">
                {t.name}
              </p>
            ))}
          </div>
        </li>
      ))}
    </ol>
  )
}
