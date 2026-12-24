import { useState } from 'react'
import { Clock, Phone, Trash2, UserCheck } from '../icons.js'
import { plainError } from '../../lib/errors.js'
import { pop } from '../../lib/pop.js'
import { supabase } from '../../lib/supabaseClient.js'
import { divisionLabel, formatDateTime } from '../../utils/format.js'
import { ErrorNote, StatusBadge } from '../ui.jsx'

const HOLDS = [
  [3, '3 hours'],
  [12, '12 hours'],
  [24, '24 hours'],
  [48, '2 days'],
  [72, '3 days']
]
const isOpenOffer = t => t.payment_status === 'OFFERED' && new Date(t.offer_expires_at) > new Date()
const holdsSpot = t => ['PENDING', 'APPROVED'].includes(t.payment_status) || isOpenOffer(t)

export default function Waitlist({ teams, tournaments, tournamentId, reload }) {
  const [hours, setHours] = useState(24)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const waiting = teams
    .filter(
      t =>
        ['WAITLISTED', 'OFFERED'].includes(t.payment_status) &&
        (!tournamentId || t.tournament_id === tournamentId)
    )
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
  if (!waiting.length) return null

  const freeSpots = t => {
    const max = tournaments.find(x => x.id === t.tournament_id)?.max_teams_per_division ?? 0
    return (
      max -
      teams.filter(
        x =>
          x.id !== t.id &&
          x.tournament_id === t.tournament_id &&
          x.division === t.division &&
          holdsSpot(x)
      ).length
    )
  }
  const run = async (request, done) => {
    setSaving(true)
    const { error } = await request
    if (!error && done) pop(...done)
    setError(plainError(error))
    await reload()
    setSaving(false)
  }
  const remove = t => {
    if (window.confirm(`Remove ${t.team_name} from the waitlist? Their roster is deleted too.`))
      run(supabase.from('teams').delete().eq('id', t.id), [
        'trash',
        'Removed from waitlist',
        t.team_name
      ])
  }

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-[13px] sm:mb-[17px]">
        <h2 className="dh-h2">Waitlist</h2>
        <label className="flex items-center gap-2.5 text-sm font-medium">
          Hold an offered spot for
          <select
            className="dh-input !w-auto"
            value={hours}
            onChange={e => setHours(Number(e.target.value))}
          >
            {HOLDS.map(([h, label]) => (
              <option key={h} value={h}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="mb-3 text-sm leading-[21px] text-muted">
        Nothing is sent automatically. After you offer a spot, call or text the captain and ask them
        to pay from the My Team page.
      </p>
      {error && (
        <div className="mb-3">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      <ul className="grid md:grid-cols-2 gap-3">
        {waiting.map(t => {
          const offered = isOpenOffer(t)
          const free = freeSpots(t) > 0
          return (
            <li key={t.id} className="dh-card p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[17px] leading-[23px] font-semibold break-words">
                    {t.team_name}
                  </p>
                  <p className="text-[13px] leading-[19px] font-medium text-muted">
                    {t.tracking_code} · {divisionLabel(t.division)} · {t.tournament?.name}
                  </p>
                </div>
                <StatusBadge status={offered ? 'OFFERED' : 'WAITLISTED'} />
              </div>
              <p className="flex flex-wrap items-center gap-x-4 text-sm">
                <span>{t.captain_name}</span>
                <a
                  href={`tel:${t.contact_number.replace(/[^\d+]/g, '')}`}
                  className="dh-link min-h-[44px]"
                >
                  <Phone size={16} /> {t.contact_number}
                </a>
              </p>
              <p className="flex items-center gap-2 text-[13px] text-muted">
                <Clock size={16} className="shrink-0" />{' '}
                {t.payment_status === 'WAITLISTED'
                  ? `Waiting since ${formatDateTime(t.created_at)}`
                  : offered
                    ? `Must pay by ${formatDateTime(t.offer_expires_at)}`
                    : `Offer ran out ${formatDateTime(t.offer_expires_at)}`}
              </p>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  disabled={saving || !free}
                  onClick={() =>
                    run(supabase.rpc('offer_spot', { p_team: t.id, p_hours: hours }), [
                      'check',
                      offered ? 'More time given' : 'Spot offered',
                      `Call or text ${t.captain_name}`
                    ])
                  }
                  className="dh-btn-primary dh-btn-sm flex-1"
                >
                  <UserCheck size={17} />{' '}
                  {!free
                    ? 'No free spot yet'
                    : offered
                      ? 'Give more time'
                      : t.payment_status === 'OFFERED'
                        ? 'Offer again'
                        : 'Offer spot'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => remove(t)}
                  aria-label={`Remove ${t.team_name}`}
                  className="dh-btn-outline dh-btn-sm"
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
