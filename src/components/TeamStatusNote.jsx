import { formatDateTime } from '../utils/format.js'
import PaymentFixForm from './PaymentFixForm.jsx'
import { ErrorNote } from './ui.jsx'

const YELLOW = 'bg-[#FFF8D8] text-[#635113]'
const MESSAGES = {
  PENDING: 'The organizers are checking your payment. Your spot is confirmed once they approve it.',
  APPROVED:
    'Your payment is verified and your team is in. Your matches appear on the My Team page once the bracket is drawn.'
}

export default function TeamStatusNote({ team, isAdmin, onSent }) {
  const { payment_status: status } = team
  const form = offered => (
    <PaymentFixForm key={team.code + status} {...{ code: team.code, isAdmin, onSent, offered }} />
  )
  if (status === 'REJECTED')
    return (
      <>
        <ErrorNote>
          <b>Payment rejected.</b> {team.rejection_reason}
        </ErrorNote>
        {form(false)}
      </>
    )
  if (status === 'OFFERED') {
    return (
      <>
        <Note className={YELLOW}>
          <b>A spot is open for your team.</b>{' '}
          {team.offer_expires_at
            ? `Pay by ${formatDateTime(team.offer_expires_at)} PHT to keep it.`
            : 'Pay soon to keep it.'}
        </Note>
        {form(true)}
      </>
    )
  }
  if (status === 'WAITLISTED') {
    return (
      <Note className={YELLOW}>
        <b>
          {team.waitlist_position
            ? `You're number ${team.waitlist_position} on the waitlist.`
            : "You're on the waitlist."}
        </b>{' '}
        Don't pay yet. The organizers will call or text your captain if a spot opens, and you can
        pay from this page.
      </Note>
    )
  }
  return (
    <Note className={status === 'APPROVED' ? 'bg-[#DCF8E9] text-[#006444]' : YELLOW}>
      {MESSAGES[status]}
    </Note>
  )
}

const Note = ({ className, children }) => (
  <p
    className={`rounded-[9px] px-3.5 py-[13px] sm:px-4 sm:py-[15px] text-sm leading-[21px] font-medium ${className}`}
  >
    {children}
  </p>
)
