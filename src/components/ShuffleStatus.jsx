import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Clock, CreditCard, Ticket } from './icons.js'
import { formatDateTime, manilaToday, peso } from '../utils/format.js'
import { useTournaments } from '../lib/useTournaments.js'
import { dayEvent } from '../utils/calendar.js'
import AddToCalendar from './AddToCalendar.jsx'
import MyShuffleTeam from './MyShuffleTeam.jsx'
import TicketModal from './TicketModal.jsx'
import { StatusBadge } from './ui.jsx'

export default function ShuffleStatus({ player: p, isAdmin }) {
  const [showTicket, setShowTicket] = useState(false)
  const { tournaments } = useTournaments()
  const game = tournaments.find(t => t.id === p.tournament_id)
  const pending = p.payment_status === 'PENDING'
  const rejected = p.payment_status === 'REJECTED'
  const note = rejected
    ? `Your payment was rejected${p.rejection_reason ? `: ${p.rejection_reason}` : '.'} To play, register again with the correct payment.`
    : p.pays_cash
      ? `Bring ${peso(p.fee)} in cash and show this code to the organizers. You're in the game once they receive it.`
      : 'The organizers are checking your payment.'

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[21px] leading-7 sm:text-2xl font-bold break-words">
            {p.player_name}
          </h2>
          <p className="mt-1 text-[13px] leading-[19px] sm:text-sm sm:leading-[22px] font-medium text-muted">
            {p.tournament_name} · Shuffle game
          </p>
        </div>
        <StatusBadge status={p.payment_status}>
          {pending && (
            <>
              <Clock size={14} /> Pending
            </>
          )}
        </StatusBadge>
      </div>
      <dl className="flex flex-col sm:grid sm:grid-cols-3 gap-2.5 sm:gap-[26px] border-t border-line pt-4 sm:pt-5 text-sm sm:text-[15px]">
        {[
          ['Position', p.position],
          ['Fee', Number(p.fee) ? `${peso(p.fee)}${p.pays_cash ? ' in cash' : ''}` : 'Free'],
          ['Submitted', `${formatDateTime(p.created_at)} PHT`]
        ].map(([label, value]) => (
          <div key={label} className="flex sm:block items-center justify-between gap-4">
            <dt className="text-muted sm:text-[13px] sm:leading-[18px]">{label}</dt>
            <dd className="font-semibold leading-[22px] sm:mt-[3px]">{value}</dd>
          </div>
        ))}
      </dl>
      {p.payment_status === 'APPROVED' ? (
        <MyShuffleTeam code={p.code} tournamentId={p.tournament_id} />
      ) : (
        <p
          className={`rounded-[9px] px-3.5 py-[13px] sm:px-4 text-sm leading-[21px] font-medium break-words ${rejected ? 'bg-[#FFE5E2] text-[#AE2424]' : 'bg-[#EEF2F7]'}`}
        >
          {note}
        </p>
      )}
      <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
        {isAdmin && (
          <Link to="/admin?tab=payments" className="dh-btn-green">
            <CreditCard size={18} /> Go to payments
          </Link>
        )}
        <Link
          to={`/${rejected ? 'register' : 'shuffle'}?tournament=${p.tournament_id}`}
          className="dh-btn-primary"
        >
          {rejected ? 'Register again' : 'View the game'} <ArrowRight size={18} />
        </Link>
        {!rejected && (
          <button type="button" onClick={() => setShowTicket(true)} className="dh-btn-outline">
            <Ticket size={18} /> View ticket
          </button>
        )}
      </div>
      {p.payment_status === 'APPROVED' && game?.date >= manilaToday() && (
        <AddToCalendar events={[dayEvent(game)]} className="border-t border-line pt-4 sm:pt-5" />
      )}
      {showTicket && (
        <TicketModal team={p.player_name} code={p.code} onClose={() => setShowTicket(false)} />
      )}
    </>
  )
}
