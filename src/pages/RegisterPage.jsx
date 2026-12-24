import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Loader2,
  MapPin,
  Phone,
  Plus,
  Ticket,
  Trash2,
  User,
  Users,
  Trophy
} from '../components/icons.js'
import { pop } from '../lib/pop.js'
import { plainError } from '../lib/errors.js'
import { supabase, uploadScreenshot } from '../lib/supabaseClient.js'
import { rememberTeam } from '../lib/myTeams.js'
import { useCopy } from '../lib/useCopy.js'
import { useTournaments } from '../lib/useTournaments.js'
import {
  divisionLabel,
  formatDate,
  formatWhen,
  hasTeams,
  isAccepting,
  MIN_PLAYERS,
  peso,
  playerLimit,
  POSITIONS,
  splitTitle,
  typeLabel
} from '../utils/format.js'
import { SkeletonForm } from '../components/Skeleton.jsx'
import PaymentFields from '../components/PaymentFields.jsx'
import { Agreement, Stepper, StepTitle, TournamentSelect } from '../components/RegisterParts.jsx'
import ShuffleForm from '../components/ShuffleForm.jsx'
import ShareButton from '../components/ShareButton.jsx'
import { CopyIcon, SuccessCheck } from '../components/Swap.jsx'
import TicketModal from '../components/TicketModal.jsx'
import TournamentRules from '../components/TournamentRules.jsx'
import {
  ChoiceButton,
  EmptyState,
  ErrorNote,
  IconInput,
  PhotoBanner,
  StatusBadge
} from '../components/ui.jsx'

const newPlayer = (position = 'Outside') => ({
  key: Math.random(),
  player_name: '',
  jersey_number: '',
  position
})

export default function RegisterPage() {
  const [params] = useSearchParams()
  const { tournaments, loading, error: loadError } = useTournaments()
  const accepting = tournaments.filter(isAccepting)
  // Team events first, so "Register Your Team" never opens on a shuffle game by default.
  const available = [...accepting.filter(hasTeams), ...accepting.filter(t => !hasTeams(t))]

  const [step, setStep] = useState(1)
  const [form, setForm] = useState({
    tournamentId: params.get('tournament') || '',
    division: params.get('division') || '',
    teamName: '',
    captain: '',
    contact: '',
    method: 'GCash',
    reference: ''
  })
  const [players, setPlayers] = useState(() =>
    ['Setter', 'Outside', 'Middle', 'Opposite', 'Outside', 'Libero'].map(newPlayer)
  )
  const [file, setFile] = useState(null)
  const [agreed, setAgreed] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(null)
  const uploaded = useRef(null)
  const [spots, setSpots] = useState([]) // empty until 15_waitlist.sql has been run

  // A shared link to an event that has closed must not open a different event's form.
  const closed = tournaments.find(t => t.id === form.tournamentId && !isAccepting(t))
  const tournament = closed
    ? undefined
    : available.find(t => t.id === form.tournamentId) || available[0]
  const shuffle = tournament && !hasTeams(tournament)
  const cash = form.method === 'Cash'
  const division = tournament?.divisions.includes(form.division)
    ? form.division
    : tournament?.divisions[0]
  const maxPlayers = tournament ? playerLimit(tournament) : MIN_PLAYERS
  const waitlist = spots.find(s => s.division === division)?.can_register === false
  useEffect(() => {
    if (!tournament || shuffle) return
    supabase
      .rpc('division_spots', { p_tournament: tournament.id })
      .then(({ data }) => setSpots(data || []))
  }, [tournament?.id, step])
  const set = patch => setForm(f => ({ ...f, ...patch }))

  const problem = () => {
    if (step === 1 && (!form.teamName.trim() || !form.captain.trim() || !form.contact.trim())) {
      return 'Enter your team name, captain and contact number.'
    }
    if (step === 2) {
      if (players.length < MIN_PLAYERS) return `Add at least ${MIN_PLAYERS} players.`
      if (players.length > maxPlayers)
        return `This tournament allows up to ${maxPlayers} players per team. Remove ${players.length - maxPlayers}.`
      if (players.some(p => !p.player_name.trim())) return 'Every player needs a name.'
      const numbers = players
        .map(p => p.jersey_number)
        .filter(Boolean)
        .map(Number)
      if (new Set(numbers).size !== numbers.length)
        return 'Two players have the same jersey number.'
    }
    if (step === 3 && !agreed && waitlist)
      return 'Tick the box to agree to the terms and privacy notice.'
    if (step === 3 && !waitlist) {
      if (!cash && form.reference.replace(/\s/g, '').length < 4)
        return 'Enter the reference number from your receipt.'
      if (!cash && !file) return 'Add a screenshot of your payment.'
      if (!agreed) return 'Tick the box to agree to the terms and privacy notice.'
    }
    return ''
  }

  const goTo = n => {
    setError('')
    setStep(n)
    window.scrollTo(0, 0)
  }

  const submit = async e => {
    e.preventDefault()
    const message = problem()
    if (message) return setError(message)
    if (step < 3) return goTo(step + 1)

    setError('')
    setSubmitting(true)
    try {
      // Keep the upload if the next step fails, so a retry doesn't send the file twice.
      if (!waitlist && !cash && uploaded.current?.file !== file) {
        uploaded.current = { file, path: await uploadScreenshot(file) }
      }
      const { data: code, error } = await supabase.rpc(
        waitlist ? 'join_waitlist' : 'register_team',
        {
          p_tournament_id: tournament.id,
          p_division: division,
          p_team_name: form.teamName,
          p_captain_name: form.captain,
          p_contact_number: form.contact,
          ...(!waitlist && {
            p_payment_method: form.method,
            p_payment_ref_no: cash ? null : form.reference,
            p_screenshot_path: cash ? null : uploaded.current.path
          }),
          p_players: players.map(p => ({
            player_name: p.player_name,
            jersey_number: p.jersey_number === '' ? null : Number(p.jersey_number),
            position: p.position
          }))
        }
      )
      if (error?.code === '23505') {
        throw new Error(
          'That reference number has already been used for a registration. If your payment was rejected, fix it on the Check Status page instead. Otherwise check your receipt or contact the organizers.'
        )
      }
      if (error) throw new Error(plainError(error))
      rememberTeam(code)
      pop('check', waitlist ? 'Added to the waitlist' : 'Registration sent', form.teamName.trim())
      setDone({
        code,
        name: form.teamName.trim(),
        tournament: tournament.name,
        detail: `${divisionLabel(division)} division · ${players.length} players`,
        status: waitlist ? 'WAITLISTED' : 'PENDING',
        note: waitlist
          ? "Don't pay yet. If a spot opens, the organizers will call or text your captain, and you can pay from the My Team page."
          : cash
            ? `Bring ${peso(tournament.registration_fee)} in cash and show this code to the organizers. Your spot is confirmed once they receive your payment.`
            : 'Your roster and receipt have been submitted. Your spot is confirmed once the organizer approves your payment.',
        next: { to: '/team', label: 'Open team page' }
      })
      window.scrollTo(0, 0)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (done) return <Submitted {...done} />

  return (
    <div className="w-full max-w-[1232px] mx-auto px-4 sm:px-6 pt-1 pb-[30px] sm:pt-6 sm:pb-[60px]">
      <Link to="/" className="dh-link min-h-[44px] gap-2 text-sm">
        <ArrowLeft size={16} /> Back to tournaments
      </Link>
      <h1 className="dh-heading text-[30px] leading-[40px] sm:text-[46px] sm:leading-[56px] mb-[17px] sm:mt-1 sm:mb-7">
        {shuffle ? 'Player registration' : 'Team registration'}
      </h1>

      {!tournament ? (
        loadError ? (
          <ErrorNote>{loadError}</ErrorNote>
        ) : loading ? (
          <SkeletonForm />
        ) : closed ? (
          <EmptyState>
            <p>
              Registration for <b>{closed.name}</b> is closed.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2.5">
              <Link
                to={`/${hasTeams(closed) ? 'brackets' : 'shuffle'}?tournament=${closed.id}`}
                className="dh-btn-primary"
              >
                {hasTeams(closed) ? 'View brackets' : 'View the game'}
              </Link>
              {available.length > 0 && (
                <button
                  type="button"
                  onClick={() => set({ tournamentId: '' })}
                  className="dh-btn-outline"
                >
                  See open tournaments
                </button>
              )}
            </div>
          </EmptyState>
        ) : (
          <EmptyState>Registration is closed right now. Check back soon.</EmptyState>
        )
      ) : (
        <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_386px] gap-4 lg:gap-[30px] items-start">
          {shuffle ? (
            <ShuffleForm
              key={tournament.id}
              tournament={tournament}
              tournaments={available}
              onTournament={tournamentId => set({ tournamentId })}
              onDone={setDone}
            />
          ) : (
            <form onSubmit={submit} noValidate className="dh-card min-w-0">
              <Stepper
                step={step}
                labels={['Team details', 'Roster', waitlist ? 'Waitlist' : 'Payment']}
              />
              <div key={step} className="t-page px-4 py-5 sm:p-8 space-y-[19px] sm:space-y-[23px]">
                {step === 1 && (
                  <TeamStep
                    {...{ form, set, tournament, division, spots }}
                    tournaments={available}
                  />
                )}
                {step === 2 && (
                  <RosterStep players={players} setPlayers={setPlayers} max={maxPlayers} />
                )}
                {step === 3 && waitlist && (
                  <WaitlistStep
                    {...{ division, agreed, setAgreed }}
                    waiting={spots.find(s => s.division === division).waiting}
                  />
                )}
                {step === 3 && !waitlist && (
                  <PaymentStep
                    {...{ form, set, file, setFile, setError, agreed, setAgreed }}
                    fee={tournament.registration_fee}
                  />
                )}
                <ErrorNote>{error}</ErrorNote>
              </div>
              <div className="flex items-center justify-between gap-[11px] px-4 sm:px-8 py-[15px] sm:py-[22px] border-t border-line">
                {step === 1 ? (
                  <Link to="/" className="dh-btn-outline !text-ink px-3.5 sm:px-[18px]">
                    Cancel
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => goTo(step - 1)}
                    className="dh-btn-outline !text-ink gap-2 px-3.5 sm:px-[18px]"
                  >
                    <ArrowLeft size={18} /> Back
                  </button>
                )}
                <button
                  type="submit"
                  disabled={submitting}
                  className="dh-btn-primary flex-1 sm:flex-none min-w-0 px-3.5 sm:px-[21px] min-[360px]:whitespace-nowrap max-[359px]:[&>svg]:hidden"
                >
                  {step === 1 && (
                    <>
                      Continue to roster <ArrowRight size={19} />
                    </>
                  )}
                  {step === 2 && (
                    <>
                      Continue{waitlist ? '' : ' to payment'} <ArrowRight size={19} />
                    </>
                  )}
                  {step === 3 &&
                    (submitting ? (
                      <>
                        Submitting… <Loader2 size={19} className="animate-spin" />
                      </>
                    ) : (
                      <>
                        {waitlist ? 'Join the waitlist' : 'Submit registration'} <Check size={19} />
                      </>
                    ))}
                </button>
              </div>
            </form>
          )}
          <Summary tournament={tournament} division={division} />
        </div>
      )}
    </div>
  )
}

function TeamStep({ form, set, tournament, division, spots, tournaments }) {
  return (
    <>
      <StepTitle title="Team details">
        Choose a division and enter the contact details for your captain.
      </StepTitle>
      <TournamentSelect
        {...{ tournament, tournaments }}
        onChange={tournamentId => set({ tournamentId })}
      />
      <label className="block">
        <span className="dh-label">Team name</span>
        <IconInput
          icon={Users}
          value={form.teamName}
          onChange={e => set({ teamName: e.target.value })}
          maxLength={60}
        />
      </label>
      <div role="group" aria-label="Division">
        <span className="dh-label">Division</span>
        <div className="grid grid-cols-3 gap-[7px] sm:gap-3">
          {tournament.divisions.map(d => (
            <ChoiceButton
              key={d}
              check
              selected={d === division}
              onClick={() => set({ division: d })}
            >
              {divisionLabel(d)}
            </ChoiceButton>
          ))}
        </div>
        <SpotsNote spots={spots.find(s => s.division === division)} />
      </div>
      <div className="grid sm:grid-cols-2 gap-[17px] sm:gap-[18px]">
        <label className="block">
          <span className="dh-label">Captain name</span>
          <IconInput
            icon={User}
            autoComplete="name"
            value={form.captain}
            onChange={e => set({ captain: e.target.value })}
            maxLength={80}
          />
        </label>
        <label className="block">
          <span className="dh-label">Contact number</span>
          <IconInput
            icon={Phone}
            type="tel"
            autoComplete="tel"
            value={form.contact}
            onChange={e => set({ contact: e.target.value })}
            maxLength={20}
          />
        </label>
      </div>
    </>
  )
}

function SpotsNote({ spots }) {
  if (!spots) return null
  return (
    <p aria-live="polite" className="mt-2.5 text-sm leading-[21px] text-muted">
      {spots.can_register ? (
        <>
          <b className="font-semibold text-ink">{spots.spots_left}</b>{' '}
          {spots.spots_left === 1 ? 'spot' : 'spots'} left in this division.
        </>
      ) : (
        <>
          <b className="font-semibold text-ink">This division is full.</b> You can join the waitlist
          without paying.
        </>
      )}
    </p>
  )
}

function WaitlistStep({ division, waiting, agreed, setAgreed }) {
  return (
    <>
      <StepTitle title="Join the waitlist">
        The {divisionLabel(division)} division is full.{' '}
        {waiting
          ? `${waiting} ${waiting === 1 ? 'team is' : 'teams are'} ahead of you.`
          : 'You would be first in line.'}
      </StepTitle>
      <p className="rounded-xl border border-line bg-paper px-4 py-4 sm:px-5 text-sm leading-[22px]">
        <b>Don't pay yet.</b> If a spot opens, the organizers will call or text your captain. You
        then have a limited time to pay from the My Team page.
      </p>
      <Agreement agreed={agreed} setAgreed={setAgreed} />
    </>
  )
}

function RosterStep({ players, setPlayers, max }) {
  const change = (key, patch) =>
    setPlayers(list => list.map(p => (p.key === key ? { ...p, ...patch } : p)))
  const columns =
    'grid grid-cols-[minmax(0,1fr)_78px_44px] sm:grid-cols-[minmax(0,1fr)_98px_170px_44px] xl:grid-cols-[minmax(0,1fr)_98px_192px_44px] gap-2 sm:gap-3'
  return (
    <>
      <StepTitle
        title="Team roster"
        aside={
          <span className="dh-pill">
            {players.length} of {max} players
          </span>
        }
      >
        Add names, jersey numbers and on-court positions. Each team needs{' '}
        {max > MIN_PLAYERS ? `${MIN_PLAYERS} to ${max}` : `exactly ${max}`} players.
      </StepTitle>
      <div className="space-y-[13px] sm:space-y-3">
        <div className={`${columns} text-[13px] sm:text-sm font-semibold`} aria-hidden="true">
          <span>Player name</span>
          <span>Jersey #</span>
          <span className="hidden sm:block">Position</span>
        </div>
        {players.map((p, i) => (
          <div
            key={p.key}
            className={`${columns} items-center ${i ? 'border-t border-rule pt-[13px] sm:border-0 sm:pt-0' : ''}`}
          >
            <input
              className="dh-input"
              aria-label={`Player ${i + 1} name`}
              value={p.player_name}
              maxLength={80}
              onChange={e => change(p.key, { player_name: e.target.value })}
            />
            <input
              className="dh-input"
              aria-label={`Player ${i + 1} jersey number`}
              inputMode="numeric"
              maxLength={2}
              value={p.jersey_number}
              onChange={e => change(p.key, { jersey_number: e.target.value.replace(/\D/g, '') })}
            />
            <span className="relative order-last sm:order-none col-span-3 sm:col-span-1">
              <span
                aria-hidden="true"
                className="sm:hidden absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] font-semibold text-muted"
              >
                Position:
              </span>
              <select
                className="dh-input !pl-[84px] sm:!pl-3.5"
                aria-label={`Player ${i + 1} position`}
                value={p.position}
                onChange={e => change(p.key, { position: e.target.value })}
              >
                {POSITIONS.map(x => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </span>
            <button
              type="button"
              aria-label={`Remove player ${i + 1}`}
              disabled={players.length === 1}
              className="dh-icon-btn bg-slate-100 sm:bg-transparent"
              onClick={() => setPlayers(list => list.filter(x => x.key !== p.key))}
            >
              <Trash2 size={19} />
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        disabled={players.length >= max}
        className="dh-btn-soft !bg-haze hover:!bg-mist w-full gap-2"
        onClick={() => setPlayers(list => [...list, newPlayer()])}
      >
        <Plus size={18} /> Add player
      </button>
    </>
  )
}

function PaymentStep({ agreed, setAgreed, ...fields }) {
  return (
    <>
      <StepTitle title="Payment">
        Pay online and upload the receipt, or pay in cash in person.
      </StepTitle>
      <PaymentFields {...fields} />
      <Agreement agreed={agreed} setAgreed={setAgreed} />
    </>
  )
}

function Summary({ tournament: t, division }) {
  const [open, setOpen] = useState(false)
  const [first, second] = splitTitle(t.name)
  const rows = [
    [Trophy, 'Type', typeLabel(t)],
    [Calendar, 'Date and time', formatWhen(t)],
    [MapPin, 'Venue', t.venue || 'To be announced'],
    ...(t.registration_closes
      ? [[Clock, 'Registration closes', formatDate(t.registration_closes)]]
      : []),
    ...(hasTeams(t)
      ? [
          [Users, 'Division', divisionLabel(division)],
          [
            Users,
            'Players per team',
            playerLimit(t) > MIN_PLAYERS ? `${MIN_PLAYERS} to ${playerLimit(t)}` : `${MIN_PLAYERS}`
          ]
        ]
      : [])
  ]
  return (
    <aside>
      <div className="dh-card overflow-hidden">
        <PhotoBanner className="min-h-[113px] lg:min-h-[156px] flex items-center px-[18px] py-4 lg:px-6">
          <p className="dh-heading text-[28px] leading-[33px] lg:text-[33px] lg:leading-[39px]">
            {first}
            <br />
            <span className="text-gold">{second}</span>
          </p>
        </PhotoBanner>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="lg:hidden w-full flex items-center justify-between min-h-[44px] px-[17px] text-sm font-semibold text-royal"
        >
          Tournament details{' '}
          <ChevronDown size={18} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        <div className="t-fold t-fold-phone" data-open={open ? '' : undefined}>
          <div>
            <dl className="px-[17px] pt-2 pb-5 lg:p-6 space-y-5">
              {rows.map(([Icon, label, value]) => (
                <div key={label} className="flex gap-3.5">
                  <Icon size={20} className="mt-0.5 shrink-0 text-royal" />
                  <div>
                    <dt className="text-[13px] leading-[18px] font-medium text-muted">{label}</dt>
                    <dd className="mt-[3px] text-[15px] leading-[22px] font-semibold">{value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </div>
        </div>
        <div className="flex items-center justify-between px-[17px] py-[13px] lg:px-6 lg:py-[22px] border-t border-line">
          <span className="text-[15px] font-semibold">
            {hasTeams(t) ? 'Registration fee' : 'Fee per player'}
          </span>
          <span className="text-[19px] leading-[26px] lg:text-[23px] lg:leading-[30px] font-bold text-royal">
            {peso(t.registration_fee)}
          </span>
        </div>
      </div>
      {!hasTeams(t) && (
        <Link to={`/shuffle?tournament=${t.id}`} className="dh-btn-outline w-full mt-4">
          <Users size={18} /> See who's playing
        </Link>
      )}
      <TournamentRules tournament={t} className="mt-4" />
      <ShareButton
        title={t.name}
        text={`${t.name}, ${formatWhen(t)}`}
        path={`/register?tournament=${t.id}${hasTeams(t) ? `&division=${division}` : ''}`}
        className="dh-btn-outline w-full mt-4"
      >
        Share this tournament
      </ShareButton>
      <p className="mt-3.5 flex items-center justify-center gap-2 text-sm text-muted">
        Already registered?{' '}
        <Link to="/status" className="dh-link min-h-[44px]">
          Check Status
        </Link>
      </p>
    </aside>
  )
}

function Submitted({ code, name, tournament, detail, status, note, next }) {
  const [copied, copy] = useCopy()
  const [showTicket, setShowTicket] = useState(status === 'PENDING')
  const [celebrate, setCelebrate] = useState(!showTicket) // the ticket covers the check, so it waits
  return (
    <div className="max-w-[744px] mx-auto px-4 sm:px-6 pt-7 pb-8 sm:pt-[70px] sm:pb-16">
      <div className="dh-card !rounded-[15px] sm:!rounded-[18px] overflow-hidden">
        <PhotoBanner className="flex flex-col gap-3 px-[19px] py-[22px] sm:px-9 sm:py-8">
          <p className="flex items-center gap-2.5 text-[15px] leading-[22px] font-semibold sm:text-base">
            <SuccessCheck size={21} play={celebrate} className="text-gold" />{' '}
            {status === 'WAITLISTED'
              ? "You're on the waitlist"
              : status === 'APPROVED'
                ? "You're in"
                : 'Registration submitted'}
          </p>
          <h1 className="dh-heading max-w-[80%] text-[30px] leading-[36px] sm:text-[38px] sm:leading-[46px]">
            {tournament}
          </h1>
        </PhotoBanner>
        <div className="px-[19px] py-[23px] sm:px-9 sm:py-8 space-y-5 sm:space-y-[26px]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[23px] leading-[29px] sm:text-2xl font-bold break-words">
                {name}
              </h2>
              <p className="mt-[5px] text-sm leading-[22px] text-muted">{detail}</p>
            </div>
            <StatusBadge status={status}>
              {status === 'PENDING' && (
                <>
                  <Clock size={14} /> Pending verification
                </>
              )}
            </StatusBadge>
          </div>
          <div className="rounded-xl border border-dashed border-[#9EB9DD] bg-haze px-3.5 py-[19px] sm:px-5 sm:py-[25px] text-center">
            <p className="text-sm leading-5 font-semibold text-royal">Your tracking code</p>
            <p className="mt-1 flex items-center justify-center gap-1.5 text-[34px] leading-[42px] sm:text-[39px] sm:leading-[48px] font-bold text-navy">
              {code}
              <button
                type="button"
                onClick={() => copy(code)}
                aria-label="Copy tracking code"
                className="dh-icon-btn text-royal"
              >
                <CopyIcon copied={copied} size={21} />
              </button>
            </p>
            <p className="text-sm leading-[22px] text-muted" aria-live="polite">
              {copied ? 'Copied.' : 'Save this code to check your registration status.'}
            </p>
            {status === 'PENDING' && (
              <button
                type="button"
                onClick={() => setShowTicket(true)}
                className="dh-btn-primary mt-3"
              >
                <Ticket size={18} /> View ticket
              </button>
            )}
          </div>
          <p className="text-sm leading-[22px] sm:text-[15px] sm:leading-6 text-muted">{note}</p>
        </div>
        <div className="flex flex-col-reverse sm:flex-row justify-between gap-2.5 px-[19px] py-[18px] sm:px-9 sm:py-6 border-t border-line">
          <Link to="/" className="dh-btn-outline !border-line">
            <ArrowLeft size={18} /> Back to tournaments
          </Link>
          <Link to={next.to} className="dh-btn-primary">
            {next.label} <ArrowRight size={18} />
          </Link>
        </div>
      </div>
      {showTicket && (
        <TicketModal
          team={name}
          code={code}
          onClose={() => {
            setShowTicket(false)
            setCelebrate(true)
          }}
        />
      )}
    </div>
  )
}
