import { useEffect, useRef, useState } from 'react'
import { Check, Loader2, Phone } from './icons.js'
import { plainError } from '../lib/errors.js'
import { pop } from '../lib/pop.js'
import { isMissingFunction, setupStep, supabase, uploadScreenshot } from '../lib/supabaseClient.js'
import PaymentFields from './PaymentFields.jsx'
import { ErrorNote, IconInput } from './ui.jsx'

const REPLIES = {
  WRONG_DETAILS:
    "That phone number doesn't match the one on this registration. Enter the captain's number from when you registered.",
  TOO_MANY: 'Too many wrong phone numbers. Wait an hour, or contact the organizers.'
}

export default function PaymentFixForm({ code, isAdmin, offered, onSent }) {
  const [info, setInfo] = useState(null)
  const [form, setForm] = useState({ method: 'GCash', reference: '', contact: '' })
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const uploaded = useRef(null)
  const cash = form.method === 'Cash'
  const set = patch => setForm(f => ({ ...f, ...patch }))

  useEffect(() => {
    supabase
      .rpc('payment_fix_info', { p_code: code })
      .then(({ data, error }) => setInfo(error ? { failed: error } : data[0] || {}))
  }, [code])

  const submit = async e => {
    e.preventDefault()
    if (!cash && form.reference.replace(/\s/g, '').length < 4)
      return setError('Enter the reference number from your receipt.')
    if (!cash && !file) return setError('Add a screenshot of your payment.')
    if (!form.contact.trim()) return setError("Enter the captain's contact number.")
    setError('')
    setSending(true)
    try {
      // Keep the upload if the next step fails, so a retry doesn't send the file twice.
      if (!cash && uploaded.current?.file !== file)
        uploaded.current = { file, path: await uploadScreenshot(file) }
      const { data, error } = await supabase.rpc('resubmit_payment', {
        p_code: code,
        p_contact: form.contact,
        p_method: form.method,
        p_ref_no: cash ? null : form.reference,
        p_screenshot_path: cash ? null : uploaded.current.path
      })
      if (error?.code === '23505')
        throw new Error(
          'Another team has already used that reference number. Check your receipt, or contact the organizers.'
        )
      if (error) throw new Error(plainError(error))
      if (data !== 'OK') throw new Error(REPLIES[data])
      pop('check', 'Sent for review', 'The organizers will check your payment.')
      onSent()
    } catch (err) {
      setError(err.message)
      setSending(false)
    }
  }

  if (!info) return null
  if (info.failed) {
    return isAdmin && isMissingFunction(info.failed) ? (
      <ErrorNote>{setupStep('11_payment_fix.sql')}</ErrorNote>
    ) : (
      <p className={NOTE}>To fix this payment, contact the organizers.</p>
    )
  }
  if (info.problem) return <p className={NOTE}>{info.problem}</p>
  if (info.fee == null) return null

  return (
    <form
      onSubmit={submit}
      noValidate
      className="space-y-[19px] sm:space-y-[23px] border-t border-line pt-4 sm:pt-5"
    >
      <div>
        <h3 className="text-lg sm:text-xl font-bold">
          {offered ? 'Pay for your spot' : 'Fix your payment'}
        </h3>
        <p className="mt-1 text-sm leading-[21px] text-muted">
          {offered
            ? 'Pay the registration fee, then send the reference number and a screenshot, or choose to pay in cash. You keep your tracking code and roster.'
            : "Send the correct reference number and a clear screenshot, or choose to pay in cash. Only pay again if the organizers told you the money didn't arrive. You keep your tracking code and roster."}
        </p>
      </div>
      <PaymentFields {...{ form, set, file, setFile, setError }} fee={info.fee} />
      <label className="block">
        <span className="dh-label">Captain's contact number</span>
        <IconInput
          icon={Phone}
          type="tel"
          autoComplete="tel"
          aria-describedby="fix-contact"
          value={form.contact}
          onChange={e => set({ contact: e.target.value })}
          maxLength={20}
        />
        <span id="fix-contact" className="mt-1.5 block text-[13px] leading-[18px] text-muted">
          The number you registered with, so nobody else can change your payment.
        </span>
      </label>
      <ErrorNote>{error}</ErrorNote>
      <button type="submit" disabled={sending} className="dh-btn-primary w-full sm:w-auto">
        {sending ? (
          <>
            Sending… <Loader2 size={19} className="animate-spin" />
          </>
        ) : (
          <>
            Send for review <Check size={19} />
          </>
        )}
      </button>
    </form>
  )
}

const NOTE =
  'rounded-[9px] bg-[#EEF2F7] px-3.5 py-[13px] sm:px-4 text-sm leading-[21px] font-medium text-ink'
