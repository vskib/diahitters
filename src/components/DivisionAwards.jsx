import { Award } from './icons.js'
import { divisionLabel } from '../utils/format.js'
import { championCard } from '../utils/resultCard.js'
import Podium from './Podium.jsx'
import ResultCardButton from './ResultCardButton.jsx'
import StatLeaders from './StatLeaders.jsx'

export default function DivisionAwards({ division, places, awards, leaders, tournament }) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6">
        <h2 className="dh-heading text-[26px] sm:text-[34px]">
          {divisionLabel(division)} division
        </h2>
        {places?.[0]?.place === 1 && (
          <ResultCardButton card={championCard(places[0].teams[0].name, division, tournament)}>
            Share champion
          </ResultCardButton>
        )}
      </div>
      {places && <Podium places={places} />}
      {awards.length > 0 && (
        <ul
          aria-label="Individual awards"
          className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4"
        >
          {awards.map(a => (
            <li key={a.id} className="dh-card flex items-center gap-4 px-4 py-4 sm:px-5">
              <span className="grid place-items-center w-11 h-11 shrink-0 rounded-full bg-mist text-royal">
                <Award size={23} />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] leading-5 font-semibold text-royal break-words">
                  {a.title}
                </p>
                <p className="text-[17px] leading-6 font-bold break-words">{a.player_name}</p>
                {a.team_name && <p className="text-sm text-muted break-words">{a.team_name}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {leaders.length > 0 && <StatLeaders leaders={leaders} />}
    </section>
  )
}
