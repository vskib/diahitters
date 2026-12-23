import { STATS } from '../utils/stats.js'

/** The top five of each stat in one division, as returned by stat_leaders(). */
export default function StatLeaders ({ leaders }) {
  return (
    <div className="grid md:grid-cols-3 gap-3 sm:gap-4 items-start">
      {STATS.map(s => ({ ...s, list: leaders.filter(l => l.kind === s.kind) })).filter(s => s.list.length).map(s => (
        <section key={s.kind} className="dh-card overflow-hidden">
          <h3 className="px-4 sm:px-5 py-3 bg-thead text-sm font-bold">Most {s.plural.toLowerCase()}</h3>
          <ol className="divide-y divide-rule">
            {s.list.map(l => (
              <li key={l.place} className="flex items-center gap-3 px-4 sm:px-5 py-2.5">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold break-words">{l.player_name}</p>
                  <p className="text-[13px] leading-5 text-muted break-words">{l.team_name}</p>
                </div>
                <b className="text-lg text-navy tabular-nums">{l.total}</b>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}
