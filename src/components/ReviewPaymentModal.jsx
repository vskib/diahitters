import { useEffect, useState } from 'react'
import { Check, X } from './icons.js'
import { plainError } from '../lib/errors.js'
import { pop } from '../lib/pop.js'
import { screenshotLink, supabase } from '../lib/supabaseClient.js'
import { useCopy } from '../lib/useCopy.js'
import { divisionLabel, peso } from '../utils/format.js'
import { Skeleton } from './Skeleton.jsx'
import { CopyIcon } from './Swap.jsx'
import { ErrorNote, Modal, StatusBadge } from './ui.jsx'

export default function ReviewPaymentModal({ team, onClose, onDecided }) {
  const [image, setImage] = useState({ url: '', error: '' })
  const [players, setPlayers] = useState([])
  const [copied, copy] = useCopy()
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState(team.rejection_reason || '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const cash = team.payment_method === 'Cash'
  const wallet = Boolean(team.payment_ref_no)

  useEffect(() => {
    if (team.screenshot_url) {
      screenshotLink(team.screenshot_url)
        .then(url => setImage({ url, error: '' }))
        .catch(e => setImage({ url: '', error: e.message }))
    }
    if (team.shuffle) return
    supabase
      .from('team_players')
      .select('*')
      .eq('team_id', team.id)
      .then(({ data, error }) => (error ? setError(plainError(error)) : setPlayers(data)))
  }, [team.id, team.shuffle, team.screenshot_url])

  const decide = async (payment_status, rejection_reason) => {
    setError('')
    setSaving(true)
    const { error } = await supabase
      .from(team.shuffle ? 'shuffle_registrations' : 'teams')
      .update({ payment_status, rejection_reason })
      .eq('id', team.id)
    setSaving(false)
    if (error?.code === '23505')
      return setError('Another registration already uses this reference number.')
    if (error) return setError(plainError(error))
    if (payment_status === 'REJECTED') pop('x', 'Registration rejected', team.team_name)
    else if (cash) pop('coin', 'Cash received', team.team_name)
    else pop('check', 'Payment approved', team.team_name)
    onDecided()
  }

  const rows = [
    ['Tracking code', team.tracking_code],
    ['Division', divisionLabel(team.division)],
    ...(team.shuffle
      ? [
          ['Position', team.position],
          ['Skill tier', team.skill_tier || 'None']
        ]
      : [['Captain', team.captain_name]]),
    ['Contact', team.contact_number || 'None'],
    ['Payment method', cash ? 'Cash in person' : team.payment_method || 'Free'],
    [
      'Amount due',
      <span key="fee" className="font-bold text-royal">
        {peso(team.tournament?.registration_fee)}
      </span>
    ]
  ]

  return (
    <Modal
      wide
      title="Review payment"
      badge={<StatusBadge status={team.payment_status} />}
      onClose={onClose}
      footer={
        rejecting ? (
          <>
            <button
              type="button"
              onClick={() => setRejecting(false)}
              className="dh-btn-outline !text-ink"
            >
              Back
            </button>
            <button
              type="button"
              disabled={saving || !reason.trim()}
              onClick={() => decide('REJECTED', reason.trim())}
              className="dh-btn-red"
            >
              <X size={19} /> Reject <span className="hidden sm:inline">registration</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={saving}
              onClick={() => setRejecting(true)}
              className="dh-btn-red"
            >
              <X size={19} /> Reject
            </button>
            <button
              type="button"
              disabled={saving || team.payment_status === 'APPROVED'}
              onClick={() => decide('APPROVED', null)}
              className="dh-btn-green"
            >
              <Check size={19} /> {cash ? 'Cash received' : 'Approve'}
            </button>
          </>
        )
      }
    >
      <div className="grid md:grid-cols-[minmax(0,1fr)_360px] gap-[13px] md:gap-9">
        <div className="min-w-0 space-y-2.5 md:space-y-5">
          <div>
            <h3 className="text-[19px] leading-[25px] sm:text-[23px] sm:leading-[30px] font-bold break-words">
              {team.team_name}
            </h3>
            <p className="mt-0.5 text-[13px] leading-[18px] sm:text-sm sm:leading-[22px] font-medium text-muted">
              {team.tournament?.name}
            </p>
          </div>
          {team.payment_status === 'PENDING' && team.rejection_reason && (
            <p className="rounded-[9px] bg-[#FFF8D8] px-3.5 py-3 text-sm leading-[21px] text-[#635113]">
              <b>New payment details.</b> You rejected this before: {team.rejection_reason}
            </p>
          )}
          <dl className="grid grid-cols-2 md:grid-cols-1 gap-x-[15px] gap-y-[7px] md:gap-y-4 text-sm leading-5 md:leading-[22px]">
            {rows.map(([label, value]) => (
              <div key={label} className="min-w-0 md:flex justify-between gap-4">
                <dt className="text-xs leading-4 md:text-sm md:leading-[22px] text-muted">
                  {label}
                </dt>
                <dd className="font-semibold break-words md:text-right">{value}</dd>
              </div>
            ))}
          </dl>
          {cash && team.payment_status === 'PENDING' && (
            <p className="rounded-[9px] bg-[#FFF8D8] px-3.5 py-3 text-sm leading-[21px] text-[#635113]">
              <b>Collect {peso(team.tournament?.registration_fee)} in cash first.</b> Then press
              Cash received to{' '}
              {team.shuffle ? 'add this player to the game' : "confirm this team's spot"}.
            </p>
          )}
          {wallet && (
            <div className="pt-2.5 md:pt-[22px] border-t border-slate-200">
              <p className="dh-label">Reference Number</p>
              <div className="flex items-center justify-between rounded-[9px] bg-[#EFF6FF] pl-3 sm:pl-3.5 pr-1 min-h-[44px]">
                <span className="text-base sm:text-[17px] leading-6 font-bold text-navy break-all">
                  {team.payment_ref_no}
                </span>
                <button
                  type="button"
                  onClick={() => copy(team.payment_ref_no)}
                  aria-label={copied ? 'Copied' : 'Copy reference number'}
                  title="Copy"
                  className="dh-icon-btn text-royal"
                >
                  <CopyIcon copied={copied} size={18} />
                </button>
              </div>
            </div>
          )}
          {!team.shuffle && (
            <details className="text-sm">
              <summary className="cursor-pointer py-2 font-semibold text-royal">
                Roster ({players.length})
              </summary>
              <ul className="mt-1 divide-y divide-rule">
                {players.map(p => (
                  <li key={p.id} className="flex justify-between py-2">
                    <span>
                      {p.jersey_number != null && <b>#{p.jersey_number} </b>}
                      {p.player_name}
                    </span>
                    <span className="text-slate-600">{p.position}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
        {wallet && (
          <div className="min-w-0">
            <p className="dh-label">Payment screenshot</p>
            <div className="grid place-items-center min-h-[200px] md:min-h-[320px] rounded-xl border border-slate-200 bg-paper p-2 sm:p-3.5 text-sm text-muted">
              {image.url ? (
                <a href={image.url} target="_blank" rel="noreferrer" title="Open full size">
                  <img
                    src={image.url}
                    alt={`Payment receipt from ${team.team_name}`}
                    className="max-h-[60vh] rounded-lg"
                  />
                </a>
              ) : (
                image.error ||
                (team.screenshot_url ? (
                  <Skeleton className="w-full h-[200px] md:h-[300px]" />
                ) : (
                  'No screenshot was uploaded.'
                ))
              )}
            </div>
          </div>
        )}
      </div>
      {rejecting && (
        <label className="block mt-6">
          <span className="dh-label">
            Reason for rejecting (the {team.shuffle ? 'player' : 'captain'} will see this)
          </span>
          <textarea
            autoFocus
            rows={3}
            maxLength={300}
            className="dh-input"
            value={reason}
            onChange={e => setReason(e.target.value)}
          />
        </label>
      )}
      {error && (
        <div className="mt-5">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
    </Modal>
  )
}
