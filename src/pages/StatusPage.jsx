import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Clock,
  Loader2,
  Search,
  Ticket,
  UserCheck,
  Users
} from '../components/icons.js'
import { plainError } from '../lib/errors.js'
import { supabase } from '../lib/supabaseClient.js'
import { rememberTeam } from '../lib/myTeams.js'
import { divisionLabel, formatDateTime } from '../utils/format.js'
import { SkeletonCards } from '../components/Skeleton.jsx'
import ShuffleStatus from '../components/ShuffleStatus.jsx'
import TeamStatusNote from '../components/TeamStatusNote.jsx'
import TicketModal from '../components/TicketModal.jsx'
import { ErrorNote, PhotoBanner, StatusBadge } from '../components/ui.jsx'

export default function StatusPage({ isAdmin }) {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const linkedCode = params.get('code') || ''
  const [code, setCode] = useState(linkedCode)
  const [team, setTeam] = useState(null)
  const [player, setPlayer] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showTicket, setShowTicket] = useState(false)

  const lookUp = async value => {
    setError('')
    setTeam(null)
    setPlayer(null)
    setShowTicket(false)
    setLoading(true)
    const shuffle = /^\s*SG-/i.test(value)
    const { data, error } = await supabase.rpc(shuffle ? 'shuffle_status' : 'registration_status', {
      p_code: value
    })
    const more =
      ['WAITLISTED', 'OFFERED'].includes(data?.[0]?.payment_status) &&
      (await supabase.rpc('my_team', { p_code: value })).data
    setLoading(false)
    if (error) setError(plainError(error))
    else if (!data.length)
      setError(`No registration found for ${value.toUpperCase()}. Check the code and try again.`)
    else if (shuffle) setPlayer({ ...data[0], code: value.trim().toUpperCase() })
    else setTeam({ ...more, ...data[0], code: value.trim().toUpperCase() })
  }

  useEffect(() => {
    if (linkedCode) lookUp(linkedCode)
  }, [linkedCode])

  const submit = e => {
    e.preventDefault()
    const value = code.trim()
    if (!value) return setError('Enter your tracking code.')
    if (value === linkedCode) lookUp(value)
    else setParams({ code: value })
  }

  const clear = () => {
    setTeam(null)
    setPlayer(null)
    setError('')
    setCode('')
    setParams({})
  }

  return (
    <div className="max-w-[784px] mx-auto px-4 sm:px-6 pt-7 pb-8 sm:pt-[86px] sm:pb-[60px]">
      <div className={CARD}>
        <PhotoBanner className="flex flex-col gap-3 sm:gap-2.5 px-[19px] py-[22px] sm:px-9 sm:py-8">
          <p className="dh-eyebrow">
            <Ticket size={21} className="text-gold" /> Registration
          </p>
          <h1 className="dh-heading text-[34px] leading-[42px] sm:text-[44px] sm:leading-[54px]">
            Check status
          </h1>
        </PhotoBanner>
        <form onSubmit={submit} className="px-[19px] py-[22px] sm:px-9 sm:py-8">
          <label
            htmlFor="code"
            className="block mb-4 sm:mb-[19px] text-[15px] leading-[22px] text-muted"
          >
            Enter the tracking code from your registration confirmation.
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <span className="relative flex-1">
              <Search
                size={20}
                aria-hidden="true"
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600"
              />
              <input
                id="code"
                className="dh-input min-h-[52px] pl-12 !text-base font-semibold uppercase tracking-[0.3px]"
                placeholder="DH-0000"
                autoComplete="off"
                value={code}
                onChange={e => setCode(e.target.value)}
              />
            </span>
            <button
              type="submit"
              disabled={loading}
              className="dh-btn-primary sm:min-h-[52px] sm:px-[22px]"
            >
              Check Status{' '}
              {loading ? <Loader2 size={18} className="animate-spin" /> : <ArrowRight size={18} />}
            </button>
          </div>
        </form>
      </div>

      <div aria-live="polite">
        {loading && <SkeletonCards count={1} className="mt-[18px] sm:mt-6" />}
        {error && (
          <div className="mt-[18px] sm:mt-6">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
        {player && (
          <section
            className={`${CARD} mt-[18px] sm:mt-6 px-[19px] py-5 sm:px-9 sm:py-[30px] space-y-4 sm:space-y-[22px]`}
          >
            <ShuffleStatus key={player.code} player={player} isAdmin={isAdmin} />
            <button type="button" onClick={clear} className="dh-link min-h-[44px] text-sm">
              Clear result
            </button>
          </section>
        )}
        {team && (
          <section
            className={`${CARD} mt-[18px] sm:mt-6 px-[19px] py-5 sm:px-9 sm:py-[30px] space-y-4 sm:space-y-[22px]`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-[21px] leading-7 sm:text-2xl font-bold break-words">
                  {team.team_name}
                </h2>
                <p className="mt-1 text-[13px] leading-[19px] sm:text-sm sm:leading-[22px] font-medium text-muted">
                  {team.tournament_name}
                </p>
              </div>
              <StatusBadge status={team.payment_status}>
                {team.payment_status === 'PENDING' && (
                  <>
                    <Clock size={14} /> Pending
                  </>
                )}
              </StatusBadge>
            </div>
            <dl className="flex flex-col sm:grid sm:grid-cols-3 gap-2.5 sm:gap-[26px] border-t border-line pt-4 sm:pt-5 text-sm sm:text-[15px]">
              {[
                ['Division', divisionLabel(team.division)],
                ['Players', team.player_count],
                ['Submitted', `${formatDateTime(team.created_at)} PHT`]
              ].map(([label, value]) => (
                <div key={label} className="flex sm:block items-center justify-between gap-4">
                  <dt className="text-muted sm:text-[13px] sm:leading-[18px]">{label}</dt>
                  <dd className="font-semibold leading-[22px] sm:mt-[3px]">{value}</dd>
                </div>
              ))}
            </dl>
            <TeamStatusNote team={team} isAdmin={isAdmin} onSent={() => lookUp(team.code)} />
            <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => {
                  rememberTeam(team.code)
                  navigate('/team')
                }}
                className="dh-btn-primary"
              >
                <Users size={18} /> Open team page
              </button>
              {['PENDING', 'APPROVED'].includes(team.payment_status) && (
                <button
                  type="button"
                  onClick={() => setShowTicket(true)}
                  className="dh-btn-outline"
                >
                  <Ticket size={18} /> View ticket
                </button>
              )}
              {isAdmin && (
                <Link
                  to={`/admin?tab=teams&code=${encodeURIComponent(team.code)}`}
                  className="dh-btn-green"
                >
                  <UserCheck size={18} /> Check in this team
                </Link>
              )}
            </div>
            {showTicket && (
              <TicketModal
                team={team.team_name}
                code={team.code}
                onClose={() => setShowTicket(false)}
              />
            )}
            <div className="flex items-center justify-between gap-3 text-sm">
              <button type="button" onClick={clear} className="dh-link min-h-[44px]">
                Clear result
              </button>
              <Link to="/brackets" className="dh-link min-h-[44px]">
                View live brackets <ArrowRight size={16} />
              </Link>
            </div>
          </section>
        )}
      </div>

      <p className="mt-[18px] sm:mt-6 flex items-center justify-center gap-1.5 text-[13px] sm:text-sm text-muted">
        Not registered yet?{' '}
        <Link to="/register" className="dh-link min-h-[44px]">
          Register <ArrowRight size={16} />
        </Link>
      </p>
    </div>
  )
}

const CARD = 'dh-card !rounded-[15px] sm:!rounded-[18px] overflow-hidden'
