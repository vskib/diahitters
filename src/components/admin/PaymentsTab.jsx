import { useCallback, useEffect, useState } from 'react'
import { Clock, Eye } from '../icons.js'
import { plainError } from '../../lib/errors.js'
import { supabase, watchTable } from '../../lib/supabaseClient.js'
import { divisionLabel, formatDateTime, peso } from '../../utils/format.js'
import { feePaid } from '../../utils/money.js'
import ReviewPaymentModal from '../ReviewPaymentModal.jsx'
import { Skeleton, SkeletonRows } from '../Skeleton.jsx'
import { EmptyState, ErrorNote, StatusBadge } from '../ui.jsx'
import Waitlist from './Waitlist.jsx'

export default function PaymentsTab({ tournaments }) {
  const [teams, setTeams] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tournamentId, setTournamentId] = useState('')
  const [reviewing, setReviewing] = useState(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('teams')
      .select('*, tournament:tournaments(name, registration_fee)')
      .order('created_at', { ascending: false })
    setError(plainError(error))
    if (data) setTeams(data)
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
    return watchTable('teams', load)
  }, [load])

  const shown = teams.filter(t => !tournamentId || t.tournament_id === tournamentId)
  const pending = shown.filter(t => t.payment_status === 'PENDING').reverse()
  const decided = shown.filter(t => ['APPROVED', 'REJECTED'].includes(t.payment_status))

  const approved = decided.filter(t => t.payment_status === 'APPROVED')
  const stats = [
    ['To review', pending.length],
    ['Approved teams', approved.length],
    ['Rejected', decided.length - approved.length],
    ['Approved fees', peso(approved.reduce((sum, t) => sum + feePaid(t, t.tournament), 0))]
  ]

  return (
    <div className="space-y-6 sm:space-y-8">
      <ErrorNote>{error}</ErrorNote>
      <dl
        aria-label="Registration totals"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
      >
        {stats.map(([label, value]) => (
          <div key={label} className="dh-card px-4 py-3.5 sm:px-6 sm:py-[18px]">
            <dt className="text-[13px] leading-5 font-medium text-muted">{label}</dt>
            <dd className="mt-0.5 text-[23px] leading-[30px] sm:text-[29px] sm:leading-9 font-bold text-navy tabular-nums">
              {loading ? <Skeleton className="h-8 w-16 my-0.5" /> : value}
            </dd>
          </div>
        ))}
      </dl>
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-[13px] sm:mb-[17px]">
          <h2 className="dh-h2">Pending payments</h2>
          <select
            aria-label="Tournament"
            className="dh-input !w-full sm:!w-auto max-w-full"
            value={tournamentId}
            onChange={e => setTournamentId(e.target.value)}
          >
            <option value="">All tournaments</option>
            {tournaments.map(t => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        {loading ? (
          <SkeletonRows />
        ) : pending.length ? (
          <TeamList teams={pending} onReview={setReviewing} />
        ) : (
          <EmptyState>Nothing to review. New registrations appear here on their own.</EmptyState>
        )}
      </section>
      {!loading && <Waitlist {...{ teams, tournaments, tournamentId }} reload={load} />}
      {decided.length > 0 && (
        <section>
          <h2 className="dh-h2 mb-[13px] sm:mb-[17px]">Recent decisions</h2>
          <TeamList teams={decided} onReview={setReviewing} decided />
        </section>
      )}
      {reviewing && (
        <ReviewPaymentModal
          key={reviewing.id}
          team={reviewing}
          onClose={() => setReviewing(null)}
          onDecided={() => {
            setReviewing(null)
            load()
          }}
        />
      )}
    </div>
  )
}

function PaymentBadge({ status }) {
  return (
    <StatusBadge status={status}>
      {status === 'PENDING' && <Clock size={14} />} {status}
    </StatusBadge>
  )
}

function ReviewButton({ team, decided, onReview, className = '' }) {
  return (
    <button
      type="button"
      onClick={() => onReview(team)}
      aria-label={`${decided ? 'View' : 'Review'} ${team.team_name}`}
      className={`${decided ? 'dh-btn-outline' : 'dh-btn-primary'} dh-btn-sm ${className}`}
    >
      <Eye size={17} /> {decided ? 'View' : 'Review'}
    </button>
  )
}

function TeamList(props) {
  return (
    <>
      <TeamCards {...props} />
      <TeamTable {...props} />
    </>
  )
}

function TeamCards({ teams, onReview, decided }) {
  return (
    <ul className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-3">
      {teams.map(t => (
        <li key={t.id} className="dh-card p-4 flex flex-col gap-[11px]">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[17px] leading-[23px] font-semibold">{t.team_name}</p>
              <p className="truncate text-[13px] leading-[18px] font-medium text-muted">
                {t.tracking_code} · {t.tournament?.name}
              </p>
            </div>
            <PaymentBadge status={t.payment_status} />
          </div>
          <dl className="grid grid-cols-2 gap-x-[18px] gap-y-[11px] text-sm leading-5 font-medium">
            {[
              ['Division', divisionLabel(t.division)],
              ['Captain', t.captain_name],
              [
                'Amount',
                <b key="fee" className="font-semibold">
                  {peso(t.tournament?.registration_fee)}
                </b>
              ],
              [
                'Submitted',
                <span key="date" className="text-muted">
                  {formatDateTime(t.created_at)}
                </span>
              ]
            ].map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-xs leading-[17px] text-muted">{label}</dt>
                <dd className="mt-0.5 break-words">{value}</dd>
              </div>
            ))}
          </dl>
          {decided && (
            <p className="flex items-center justify-between gap-3 border-t border-[#E6EBF3] pt-2.5 text-[13px] font-medium text-muted">
              <span className="text-xs">Reference</span>{' '}
              <span className="break-all tabular-nums">{t.payment_ref_no}</span>
            </p>
          )}
          <ReviewButton team={t} decided={decided} onReview={onReview} className="w-full mt-auto" />
        </li>
      ))}
    </ul>
  )
}

function TeamTable({ teams, onReview, decided }) {
  return (
    <div className="dh-card hidden lg:block overflow-x-auto">
      <table className="w-full">
        <thead className="bg-thead">
          <tr>
            {['Team', 'Division', 'Captain', 'Amount', 'Submitted', 'Status'].map(h => (
              <th key={h} className="dh-th first:pl-6">
                {h}
              </th>
            ))}
            {decided && <th className="dh-th">Reference</th>}
            <th className="dh-th pr-6 !text-right">Action</th>
          </tr>
        </thead>
        <tbody>
          {teams.map(t => (
            <tr key={t.id} className="border-t border-line">
              <td className="dh-td pl-6 py-[17px]">
                <span className="block text-[15px] font-semibold">{t.team_name}</span>
                <span className="block text-[13px] leading-[18px] font-medium text-muted">
                  {t.tracking_code} · {t.tournament?.name}
                </span>
              </td>
              <td className="dh-td font-medium">{divisionLabel(t.division)}</td>
              <td className="dh-td font-medium">{t.captain_name}</td>
              <td className="dh-td font-semibold">{peso(t.tournament?.registration_fee)}</td>
              <td className="dh-td font-medium text-muted whitespace-nowrap">
                {formatDateTime(t.created_at)}
              </td>
              <td className="dh-td">
                <PaymentBadge status={t.payment_status} />
              </td>
              {decided && (
                <td className="dh-td text-[13px] font-medium text-muted tabular-nums">
                  {t.payment_ref_no}
                </td>
              )}
              <td className="dh-td pr-6 text-right">
                <ReviewButton team={t} decided={decided} onReview={onReview} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
