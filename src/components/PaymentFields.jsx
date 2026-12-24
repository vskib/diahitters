import { useEffect, useState } from 'react'
import { Hash, Info, Upload } from './icons.js'
import { paymentAccounts, paymentMethods } from '../lib/payments.js'
import { peso } from '../utils/format.js'
import { ChoiceButton, IconInput } from './ui.jsx'

const MAX_FILE = 5 * 1024 * 1024

export default function PaymentFields({ form, set, file, setFile, setError, fee, cash }) {
  const [preview, setPreview] = useState('')
  const [dragging, setDragging] = useState(false)
  const account = paymentAccounts[form.method]

  useEffect(() => {
    if (!file) return setPreview('')
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const choose = picked => {
    if (!picked) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(picked.type))
      return setError('The screenshot must be a JPG or PNG image.')
    if (picked.size > MAX_FILE) return setError('The screenshot is larger than 5 MB.')
    setError('')
    setFile(picked)
  }

  const methods = (
    <div role="group" aria-label="Payment method" className="order-1 w-full flex flex-wrap gap-2.5">
      {[...paymentMethods, ...(cash ? ['Cash'] : [])].map(m => (
        <ChoiceButton
          key={m}
          selected={m === form.method}
          onClick={() => set({ method: m })}
          className={`flex-1 sm:flex-none sm:min-w-[106px] !min-h-[44px] !rounded-lg !text-sm !font-bold ${m === form.method ? 'text-royal' : m === 'Maya' ? 'text-[#006344]' : 'text-royal'}`}
        >
          {m === 'Cash' ? 'Cash in person' : m}
        </ChoiceButton>
      ))}
    </div>
  )

  if (form.method === 'Cash') {
    return (
      <div className="space-y-3 rounded-xl border border-line bg-paper px-3 py-4 sm:px-5 sm:py-[18px]">
        {methods}
        <p className="text-[17px] leading-6 sm:text-[19px] sm:leading-[26px] font-bold">
          {peso(fee)} in cash
        </p>
        <p className="text-sm leading-[21px] text-muted">
          Hand it to the organizers at the venue. Your spot is confirmed once they receive it. You
          don't need a reference number or screenshot.
        </p>
      </div>
    )
  }

  return (
    <>
      <div className="flex flex-col sm:flex-row items-center gap-[13px] sm:gap-6 rounded-xl border border-line bg-paper px-3 py-4 sm:px-5 sm:py-[18px]">
        {account.qr && (
          <img
            src={account.qr}
            alt={`${form.method} QR code`}
            className="order-2 sm:order-none w-[155px] h-[155px] shrink-0 rounded-lg border border-line bg-white p-2 object-contain"
          />
        )}
        <div className="contents sm:block sm:flex-1 sm:min-w-0 sm:space-y-3">
          {methods}
          <p className="order-3 text-[17px] leading-6 sm:text-[19px] sm:leading-[26px] font-bold text-center sm:text-left">
            {peso(fee)} to {account.name}
          </p>
          {account.number && (
            <p className="order-3 text-lg font-semibold text-royal tabular-nums">
              {account.number}
            </p>
          )}
          {account.qr && (
            <p className="order-3 text-[13px] sm:text-sm text-muted">
              Scan the QR code in your wallet app.
            </p>
          )}
          {!account.qr && !account.number && (
            <p className="order-3 flex items-start gap-[7px] text-[13px] leading-[18px] font-medium text-royal">
              <Info size={16} className="mt-px shrink-0" /> The organizers haven't added their{' '}
              {form.method} details yet. Don't send money until they appear here.
            </p>
          )}
        </div>
      </div>
      <label className="block">
        <span className="dh-label">Reference Number</span>
        <IconInput
          icon={Hash}
          value={form.reference}
          onChange={e => set({ reference: e.target.value })}
          maxLength={40}
        />
      </label>
      <div>
        <span className="dh-label">Payment Screenshot Upload</span>
        <label
          onDragOver={e => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={e => {
            e.preventDefault()
            setDragging(false)
            choose(e.dataTransfer.files[0])
          }}
          className={`block cursor-pointer rounded-[11px] border-[1.5px] border-dashed border-[#6992D0] px-4 py-5 text-center text-sm leading-[21px] text-muted hover:border-royal focus-within:border-royal focus-within:ring-2 focus-within:ring-royal/20 ${dragging ? 'bg-blue-100' : 'bg-[#F4F8FF]'}`}
        >
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={e => {
              choose(e.target.files[0])
              e.target.value = ''
            }}
          />
          {preview && file ? (
            <>
              <img
                src={preview}
                alt="Your payment screenshot"
                className="mx-auto max-h-64 rounded-lg"
              />
              <span className="mt-3 block break-all">
                {file.name} · <b className="text-royal">Choose a different image</b>
              </span>
            </>
          ) : (
            <>
              <Upload size={26} className="mx-auto mb-[7px] text-royal" />
              <span className="block sm:inline font-semibold text-royal">Choose an image</span> or
              drag and drop it here
              <span className="mt-1.5 block text-xs leading-[18px]">JPG or PNG, up to 5 MB</span>
            </>
          )}
        </label>
      </div>
    </>
  )
}
