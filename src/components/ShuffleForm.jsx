import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Loader2, Phone, User } from './icons.js'
import { pop } from '../lib/pop.js'
import { plainError } from '../lib/errors.js'
import { supabase, uploadScreenshot } from '../lib/supabaseClient.js'
import { peso, POSITIONS } from '../utils/format.js'
import PaymentFields from './PaymentFields.jsx'
import { Agreement, Stepper, StepTitle, TournamentSelect } from './RegisterParts.jsx'
import { ErrorNote, IconInput, Segmented } from './ui.jsx'

export const TIER_OPTIONS = [
  { value: '', label: 'None' },
  ...['A', 'B', 'C'].map(t => ({ value: t, label: t }))
]

export default function ShuffleForm({ tournament, tournaments, onTournament, onDone }) {
  const fee = Number(tournament.registration_fee)
  const [step, setStep] = useState(1)
  const [form, setForm] = useState({
    name: '',
    contact: '',
    position: 'Setter',
    tier: '',
    method: 'GCash',
    reference: ''
  })
  const [file, setFile] = useState(null)
  const [agreed, setAgreed] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const uploaded = useRef(null)
  const set = patch => setForm(f => ({ ...f, ...patch }))
  const wallet = fee > 0 && form.method !== 'Cash'
  const last = fee > 0 ? 2 : 1

  const problem = () => {
    if (step === 1 && (!form.name.trim() || !form.contact.trim()))
      return 'Enter your name and contact number.'
    if (step < last) return ''
    if (wallet && form.reference.replace(/\s/g, '').length < 4)
      return 'Enter the reference number from your receipt.'
    if (wallet && !file) return 'Add a screenshot of your payment.'
    if (!agreed) return 'Tick the box to agree to the terms and privacy notice.'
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
    if (step < last) return goTo(step + 1)

    setError('')
    setSubmitting(true)
    try {
      // Keep the upload if the next step fails, so a retry doesn't send the file twice.
      if (wallet && uploaded.current?.file !== file) {
        uploaded.current = { file, path: await uploadScreenshot(file) }
      }
      const { data: code, error } = await supabase.rpc('register_shuffle_player', {
        p_tournament_id: tournament.id,
        p_player_name: form.name,
        p_contact_number: form.contact,
        p_position: form.position,
        p_skill_tier: form.tier || null,
        p_payment_method: fee > 0 ? form.method : null,
        p_payment_ref_no: wallet ? form.reference : null,
        p_screenshot_path: wallet ? uploaded.current.path : null
      })
      if (error?.code === '23505') {
        throw new Error(
          'That reference number has already been used for a registration. Check your receipt or contact the organizers.'
        )
      }
      if (error) throw new Error(plainError(error))
      pop('check', fee > 0 ? 'Registration sent' : "You're in", form.name.trim())
      onDone({
        code,
        name: form.name.trim(),
        tournament: tournament.name,
        detail: `Shuffle game · ${form.position}`,
        status: fee > 0 ? 'PENDING' : 'APPROVED',
        note: !fee
          ? "You're in the player pool. Tell the organizers when you arrive, so they can add you to the draw."
          : wallet
            ? "Your receipt has been submitted. You're in the game once the organizer approves your payment."
            : `Bring ${peso(fee)} in cash and show this code to the organizers. You're in the game once they receive your payment.`,
        next: { to: `/shuffle?tournament=${tournament.id}`, label: 'View the game' }
      })
      window.scrollTo(0, 0)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="dh-card min-w-0">
      {fee > 0 && <Stepper step={step} labels={['Player details', 'Payment']} />}
      <div key={step} className="t-page px-4 py-5 sm:p-8 space-y-[19px] sm:space-y-[23px]">
        {step === 1 ? (
          <>
            <StepTitle title="Player details">
              Register yourself. The organizers draw the teams at the venue.
            </StepTitle>
            <TournamentSelect {...{ tournament, tournaments }} onChange={onTournament} />
            <div className="grid sm:grid-cols-2 gap-[17px] sm:gap-[18px]">
              <label className="block">
                <span className="dh-label">Your name</span>
                <IconInput
                  icon={User}
                  autoComplete="name"
                  value={form.name}
                  onChange={e => set({ name: e.target.value })}
                  maxLength={60}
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
              <label className="block">
                <span className="dh-label">Position</span>
                <select
                  className="dh-input"
                  value={form.position}
                  onChange={e => set({ position: e.target.value })}
                >
                  {POSITIONS.map(p => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </label>
              <div>
                <span className="dh-label">Skill tier (optional, A is highest)</span>
                <Segmented
                  full
                  label="Skill tier"
                  value={form.tier}
                  onChange={tier => set({ tier })}
                  options={TIER_OPTIONS}
                />
              </div>
            </div>
            <p className="text-[13px] leading-[18px] text-muted">
              Your name, position, tier and results are shown publicly. Your contact number is only
              for the organizers.
            </p>
          </>
        ) : (
          <>
            <StepTitle title="Payment">
              Pay online and upload the receipt, or pay in cash at the venue.
            </StepTitle>
            <PaymentFields {...{ form, set, file, setFile, setError, fee }} />
          </>
        )}
        {step === last && <Agreement agreed={agreed} setAgreed={setAgreed} solo />}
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
            onClick={() => goTo(1)}
            className="dh-btn-outline !text-ink gap-2 px-3.5 sm:px-[18px]"
          >
            <ArrowLeft size={18} /> Back
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="dh-btn-primary flex-1 sm:flex-none min-w-0 px-3.5 sm:px-[21px]"
        >
          {submitting ? (
            <>
              Submitting… <Loader2 size={19} className="animate-spin" />
            </>
          ) : step < last ? (
            <>
              Continue to payment <ArrowRight size={19} />
            </>
          ) : (
            <>
              Submit registration <Check size={19} />
            </>
          )}
        </button>
      </div>
    </form>
  )
}
