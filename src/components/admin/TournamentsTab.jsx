import { useState } from 'react'
import { ClipboardList, Pencil, Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabaseClient.js'
import { divisionLabel, formatWhen, peso, playerLimit } from '../../utils/format.js'
import { scoringText } from '../../utils/scoring.js'
import RulesModal from '../RulesModal.jsx'
import { SkeletonCards } from '../Skeleton.jsx'
import { STATUSES } from '../CreateTournamentModal.jsx'
import { EmptyState, ErrorNote } from '../ui.jsx'

export default function TournamentsTab ({ tournaments, loading, reload, onEdit }) {
  const [error, setError] = useState('')
  const [rulesFor, setRulesFor] = useState(null)

  const run = async request => {
    const { error } = await request
    setError(error ? error.message : '')
    reload()
  }
  const remove = t => {
    if (window.confirm(`Delete ${t.name}? This also deletes its teams, rosters and matches, and can't be undone.`)) {
      run(supabase.from('tournaments').delete().eq('id', t.id))
    }
  }

  return (
    <section className="space-y-4">
      <h2 className="dh-h2">Tournaments</h2>
      <ErrorNote>{error}</ErrorNote>
      {loading ? <SkeletonCards count={2} className={GRID} /> : !tournaments.length ? (
        <EmptyState>No tournaments yet. Use Create tournament to add the first one.</EmptyState>
      ) : (
        <ul className={GRID}>
          {tournaments.map(t => {
            const ruleCount = (t.points_to_win ? 1 : 0) + (t.rules?.length || 0)
            return (
              <li key={t.id} className="dh-card min-w-0 flex flex-col">
                <div className="flex-1 p-4 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-lg leading-6 font-bold break-words">{t.name}</h3>
                      <p className="mt-0.5 text-sm font-medium text-muted">{t.venue || 'Venue to be announced'}</p>
                    </div>
                    <select aria-label={`Status of ${t.name}`} value={t.status} className="dh-input !w-40 !min-h-[44px] !text-sm !font-semibold"
                      onChange={e => run(supabase.from('tournaments').update({ status: e.target.value }).eq('id', t.id))}>
                      {STATUSES.map(s => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm leading-5 font-medium">
                    {[
                      ['Date and time', formatWhen(t)],
                      ['Fee', peso(t.registration_fee)],
                      ['Divisions', t.divisions.map(divisionLabel).join(', ')],
                      ['Format', t.format],
                      ['Limits', `${t.max_teams_per_division} teams per division, ${playerLimit(t)} players per team`],
                      ['Scoring', scoringText(t) || 'No point limit']
                    ].map(([label, value]) => (
                      <div key={label} className="min-w-0"><dt className="text-xs text-muted">{label}</dt><dd className="mt-0.5 break-words">{value}</dd></div>
                    ))}
                  </dl>
                </div>
                <div className="flex flex-wrap gap-2.5 px-4 sm:px-6 py-3.5 border-t border-line">
                  <button type="button" onClick={() => onEdit(t)} aria-label={`Edit ${t.name}`} className="dh-btn-outline dh-btn-sm flex-1"><Pencil size={17} /> Edit</button>
                  <button type="button" onClick={() => setRulesFor(t)} aria-label={`Rules of ${t.name}`} className="dh-btn-soft dh-btn-sm flex-1 whitespace-nowrap">
                    <ClipboardList size={17} /> {ruleCount ? `Rules (${ruleCount})` : 'Add rules'}
                  </button>
                  <button type="button" onClick={() => remove(t)} aria-label={`Delete ${t.name}`} className="dh-btn-outline dh-btn-sm flex-1 !text-[#B52D2A] hover:!border-[#B52D2A]"><Trash2 size={17} /> Delete</button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {rulesFor && <RulesModal tournament={rulesFor} onClose={() => setRulesFor(null)} onSaved={() => { setRulesFor(null); reload() }} />}
    </section>
  )
}

const GRID = 'grid lg:grid-cols-2 gap-[15px] sm:gap-6'
