import { useState } from 'react'
import { Copy, Pencil, Trash2 } from '../icons.js'
import { plainError } from '../../lib/errors.js'
import { pop } from '../../lib/pop.js'
import { supabase } from '../../lib/supabaseClient.js'
import { useCopy } from '../../lib/useCopy.js'
import {
  divisionLabel,
  formatDate,
  formatWhen,
  hasTeams,
  isAccepting,
  lastDayToRegister,
  peso,
  playerLimit,
  shownStatus,
  typeLabel
} from '../../utils/format.js'
import { scoringText } from '../../utils/scoring.js'
import { copyTournament } from '../../utils/tournament.js'
import { SkeletonCards } from '../Skeleton.jsx'
import { CopyIcon } from '../Swap.jsx'
import { STATUSES } from '../CreateTournamentModal.jsx'
import { EmptyState, ErrorNote } from '../ui.jsx'

export default function TournamentsTab({ tournaments, loading, reload, onEdit }) {
  const [error, setError] = useState('')

  const run = async (request, done) => {
    const { error } = await request
    if (!error && done) pop(...done)
    setError(plainError(error))
    reload()
  }
  const remove = t => {
    if (
      window.confirm(
        `Delete ${t.name}? This also deletes its teams, rosters, matches, player stats and money records, and can't be undone.`
      )
    ) {
      run(supabase.from('tournaments').delete().eq('id', t.id), [
        'trash',
        'Tournament deleted',
        t.name
      ])
    }
  }

  return (
    <section className="space-y-4">
      <h2 className="dh-h2">Tournaments</h2>
      <ErrorNote>{error}</ErrorNote>
      {loading ? (
        <SkeletonCards count={2} className={GRID} />
      ) : !tournaments.length ? (
        <EmptyState>No tournaments yet. Use Create tournament to add the first one.</EmptyState>
      ) : (
        <ul className={GRID}>
          {tournaments.map(t => (
            <li key={t.id} className="dh-card min-w-0 flex flex-col">
              <div className="flex-1 p-4 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-lg leading-6 font-bold break-words">{t.name}</h3>
                    <p className="mt-0.5 text-sm font-medium text-muted">
                      {t.venue || 'Venue to be announced'}
                    </p>
                  </div>
                  <select
                    aria-label={`Status of ${t.name}`}
                    value={t.status}
                    className="dh-input !w-40 !min-h-[44px] !text-sm !font-semibold"
                    onChange={e =>
                      run(
                        supabase
                          .from('tournaments')
                          .update({ status: e.target.value })
                          .eq('id', t.id),
                        ['check', `Status set to ${e.target.value}`, t.name]
                      )
                    }
                  >
                    {STATUSES.map(s => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </div>
                {t.status === 'OPEN' && shownStatus(t) === 'CLOSED' && (
                  <p className="rounded-[9px] bg-[#FFF8D8] px-3.5 py-3 text-sm leading-[21px] text-[#635113]">
                    <b>Registration is closed.</b> The last day was{' '}
                    {formatDate(lastDayToRegister(t))}, so visitors see CLOSED. To reopen it, edit
                    the closing date.
                  </p>
                )}
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm leading-5 font-medium">
                  {[
                    ['Type', typeLabel(t)],
                    ['Date and time', formatWhen(t)],
                    ['Fee', peso(t.registration_fee)],
                    ...(hasTeams(t)
                      ? [
                          ['Divisions', t.divisions.map(divisionLabel).join(', ')],
                          ['Format', t.format],
                          [
                            'Limits',
                            `${t.max_teams_per_division} teams per division, ${playerLimit(t)} players per team`
                          ]
                        ]
                      : []),
                    ['Scoring', scoringText(t) || 'No point limit'],
                    ['Other rules', t.rules?.length ? t.rules.join(' · ') : 'None']
                  ].map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <dt className="text-xs text-muted">{label}</dt>
                      <dd className="mt-0.5 break-words">{value}</dd>
                    </div>
                  ))}
                </dl>
                {isAccepting(t) && <RegistrationLink tournament={t} />}
              </div>
              <div className="flex flex-wrap gap-2.5 px-4 sm:px-6 py-3.5 border-t border-line">
                <button
                  type="button"
                  onClick={() => onEdit(t)}
                  aria-label={`Edit ${t.name}`}
                  className="dh-btn-outline dh-btn-sm flex-1"
                >
                  <Pencil size={17} /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(copyTournament(t))}
                  aria-label={`Copy ${t.name}`}
                  className="dh-btn-outline dh-btn-sm flex-1"
                >
                  <Copy size={17} /> Copy
                </button>
                <button
                  type="button"
                  onClick={() => remove(t)}
                  aria-label={`Delete ${t.name}`}
                  className="dh-btn-outline dh-btn-sm flex-1 !text-[#B52D2A] hover:!border-[#B52D2A]"
                >
                  <Trash2 size={17} /> Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function RegistrationLink({ tournament: t }) {
  const [copied, copy] = useCopy()
  const url = `${window.location.origin}/register?tournament=${t.id}`
  return (
    <div className="border-t border-rule pt-4">
      <label className="block">
        <span className="dh-label">Registration link to share</span>
        <span className="flex gap-2.5">
          <input
            readOnly
            value={url}
            aria-label={`Registration link of ${t.name}`}
            onFocus={e => e.target.select()}
            className="dh-input min-w-0 !text-sm"
          />
          <button
            type="button"
            onClick={() => copy(url)}
            aria-label={`Copy the registration link of ${t.name}`}
            className="dh-btn-primary shrink-0"
          >
            <CopyIcon copied={copied} size={18} /> {copied ? 'Copied' : 'Copy link'}
          </button>
        </span>
      </label>
      <p className="mt-1.5 text-[13px] leading-[18px] text-muted">
        Paste it in a Facebook post. It opens this tournament's registration form.
      </p>
    </div>
  )
}

const GRID = 'grid lg:grid-cols-2 gap-[15px] sm:gap-6'
