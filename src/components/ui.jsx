import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AlertCircle, Check, X, filled } from './icons.js'
import { photoUrl } from '../lib/site.js'

const BADGES = {
  PENDING: 'bg-gold text-ink',
  LIVE: 'bg-gold text-ink',
  ONGOING: 'bg-gold text-ink',
  APPROVED: 'bg-[#DCF8E9] text-[#006444]',
  OPEN: 'bg-[#DCF8E9] text-[#006444]',
  WAITLISTED: 'bg-[#EEF2F7] text-muted',
  OFFERED: 'bg-gold text-ink',
  REJECTED: 'bg-[#FFE5E2] text-[#AE2424]',
  FINISHED: 'bg-[#E5EDF7] text-navy',
  COMPLETED: 'bg-[#E5EDF7] text-navy',
  SCHEDULED: 'bg-[#EEF2F7] text-muted',
  CLOSED: 'bg-[#EEF2F7] text-muted'
}

const BADGE_TEXT = { OFFERED: 'Spot offered' }

export function StatusBadge({ status, children }) {
  return (
    <span className={`dh-badge ${BADGES[status] || BADGES.CLOSED}`}>
      {status === 'LIVE' && (
        <span aria-hidden="true" className="w-[7px] h-[7px] rounded-full bg-navy animate-pulse" />
      )}
      {children || BADGE_TEXT[status] || status}
    </span>
  )
}

const TIERS = {
  A: 'bg-mist text-royal',
  B: 'bg-[#FFF5CA] text-[#765200]',
  C: 'bg-[#EBF0F7] text-[#394D6C]'
}

export function TierBadge({ tier, large }) {
  return (
    <span
      className={`inline-grid place-items-center shrink-0 rounded-md font-bold ${
        large ? 'w-[29px] h-7 text-[13px]' : 'w-[26px] h-6 text-xs'
      } ${TIERS[tier] || 'bg-slate-100 text-muted'}`}
      title={tier ? undefined : 'No skill tier given'}
    >
      {tier || '–'}
    </span>
  )
}

export function PageTitle({ children, aside }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 mb-3 sm:mb-6">
      <h1 className="dh-h1">{children}</h1>
      {aside}
    </div>
  )
}

/** Shakes when it appears in a form or a pop-up. Standing warnings, which aren't plain text, stay still. */
export function ErrorNote({ children, shake }) {
  if (!children) return null
  const text = typeof children === 'string'
  return (
    <div
      key={text ? children : undefined}
      role="alert"
      className={`${shake ? 't-shake-always' : text ? 't-shake' : ''} flex items-start gap-2 rounded-[9px] border border-red-200 bg-red-50 px-3.5 py-3 text-sm leading-[21px] text-red-800`}
    >
      <AlertCircle size={17} className="mt-0.5 shrink-0" /> <span>{children}</span>
    </div>
  )
}

export function EmptyState({ children }) {
  return <div className="dh-card px-5 py-10 text-center text-sm text-muted">{children}</div>
}

export function IconInput({ icon: Icon, className = '', ...props }) {
  return (
    <span className="relative block">
      <Icon
        size={19}
        aria-hidden="true"
        className="absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
      />
      <input className={`dh-input pl-10 sm:pl-11 ${className}`} {...props} />
    </span>
  )
}

/** Slides the gold highlight to the chosen option. The edge facing it leads, so it stretches a little. */
function useGlide(value, options) {
  const box = useRef(null)
  const pill = useRef(null)
  const place = glide => {
    const p = pill.current
    const on = box.current.querySelector('[aria-pressed="true"]')
    if (!on?.offsetWidth) {
      p.style.opacity = 0
      return
    }
    const left = on.offsetLeft
    const before = parseFloat(p.style.left) || 0
    const jump = !glide || p.style.opacity !== '1'
    if (jump) p.style.transition = 'none'
    else if (left !== before) p.dataset.dir = left > before ? 'right' : 'left'
    Object.assign(p.style, {
      opacity: 1,
      left: `${left}px`,
      right: `${box.current.clientWidth - left - on.offsetWidth}px`,
      top: `${on.offsetTop}px`,
      height: `${on.offsetHeight}px`
    })
    if (jump) {
      void p.offsetWidth
      p.style.transition = ''
    }
  }
  useLayoutEffect(() => place(true), [value, options.length])
  useEffect(() => {
    const observer = new ResizeObserver(() => place(false))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [])
  return { box, pill }
}

export function Segmented({ options, value, onChange, label, full }) {
  const { box, pill } = useGlide(value, options)
  return (
    <div
      ref={box}
      role="group"
      aria-label={label}
      className={`relative flex gap-[5px] w-full rounded-xl border border-line p-1 ${
        full ? 'bg-paper' : 'bg-white sm:p-[5px] sm:inline-flex sm:w-auto'
      }`}
    >
      <span ref={pill} aria-hidden="true" className="dh-glide absolute rounded-lg bg-gold" />
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`relative flex-1 min-h-[42px] sm:min-h-[40px] rounded-lg text-sm max-[359px]:!px-1 max-[359px]:text-[13px] sm:text-[15px] whitespace-nowrap ${
            full ? 'px-2 font-bold' : 'px-3 font-semibold sm:min-w-[110px]'
          } ${value === o.value ? 'text-ink' : 'text-ink hover:text-royal'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function ChoiceButton({ selected, check, className = '', children, ...props }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`inline-flex items-center justify-center gap-[5px] sm:gap-3 min-h-[46px] sm:min-h-[50px] px-1.5 sm:px-4 rounded-[9px] border text-[13px] max-[359px]:text-xs sm:text-[15px] font-semibold ${
        selected
          ? 'border-royal bg-mist ring-1 ring-inset ring-royal'
          : 'border-field bg-white hover:border-royal'
      } ${className}`}
      {...props}
    >
      {check && selected && (
        <span
          aria-hidden="true"
          className="grid max-[359px]:hidden place-items-center w-[15px] h-[15px] sm:w-[17px] sm:h-[17px] shrink-0 rounded-full bg-royal text-white"
        >
          <Check size={12} className="[&>path]:[stroke-width:64px]" />
        </span>
      )}
      {children}
    </button>
  )
}

export function NavIcon({ icon, active, ...props }) {
  const Icon = active ? filled(icon) : icon
  return <Icon {...props} />
}

export function Tabs({ tabs, value, onChange }) {
  const { box, pill } = useGlide(value, tabs)
  return (
    <div
      ref={box}
      className="relative flex justify-between sm:justify-start gap-3 sm:gap-8 border-b border-line mb-5 sm:mb-7 overflow-x-auto"
    >
      <span
        ref={pill}
        aria-hidden="true"
        className="dh-glide absolute border-b-4 border-gold pointer-events-none"
      />
      {tabs.map(({ value: v, label, icon }) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={`flex flex-col sm:flex-row items-center gap-[5px] sm:gap-2.5 px-0.5 sm:px-[3px] pt-2.5 pb-1.5 sm:pt-4 sm:pb-3 border-b-4 border-transparent text-[13px] leading-[19px] sm:text-base sm:leading-[23px] whitespace-nowrap ${
            value === v ? 'text-royal font-bold' : 'text-muted font-semibold hover:text-royal'
          }`}
        >
          <NavIcon icon={icon} active={value === v} className="w-[18px] h-[18px] sm:w-5 sm:h-5" />{' '}
          {label}
        </button>
      ))}
    </div>
  )
}

export function PhotoBanner({ children, className = '' }) {
  return (
    <div
      className={`dh-banner bg-no-repeat ${className}`}
      style={{
        backgroundImage: `linear-gradient(90deg, rgb(0,30,75) 0%, rgba(0,40,98,.96) 36%, rgba(0,35,90,.67) 56%, rgba(0,21,58,.13) 78%, rgba(0,24,47,.07) 100%), ${photoUrl('team')}`,
        backgroundSize: '100% 100%, 108% auto',
        backgroundPosition: 'left, 50% 8%'
      }}
    >
      {children}
    </div>
  )
}

const CloseModal = createContext(null)

/** A pop-up's Cancel button, which lets it animate out first. */
export function ModalCancel({ children = 'Cancel' }) {
  return (
    <button type="button" onClick={useContext(CloseModal)} className="dh-btn-outline !text-ink">
      {children}
    </button>
  )
}

export function Modal({ title, badge, onClose, children, footer, wide }) {
  const ref = useRef(null)
  const timer = useRef(null)
  const [closing, setClosing] = useState(false)
  const close = () => {
    if (timer.current) return
    setClosing(true)
    timer.current = setTimeout(() => {
      timer.current = null
      setClosing(false)
      onClose()
    }, 150)
  }
  // If a finished save closes the pop-up first, onClose must not run again.
  useEffect(
    () => () => {
      clearTimeout(timer.current)
      timer.current = null
    },
    []
  )
  useEffect(() => {
    if (!ref.current.open) ref.current.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={e => {
        e.preventDefault()
        close()
      }}
      className={`t-modal ${closing ? 'is-closing' : ''} m-auto w-[calc(100%-2rem)] ${wide ? 'max-w-[840px]' : 'max-w-2xl'} max-h-[92dvh] overscroll-contain rounded-2xl sm:rounded-[20px] bg-white text-ink shadow-[0_16px_64px_rgba(0,19,46,.24)] backdrop:bg-midnight/70`}
    >
      <div className="flex items-center justify-between gap-3 pl-[17px] pr-2 py-[9px] sm:pl-8 sm:pr-6 sm:py-[18px] border-b border-slate-200">
        <h2 className="flex items-center gap-[9px] sm:gap-3.5 text-[19px] leading-[26px] sm:text-[25px] sm:leading-[34px] font-bold">
          {title} {badge}
        </h2>
        <button type="button" onClick={close} aria-label="Close" className="dh-icon-btn">
          <X size={22} />
        </button>
      </div>
      <div className="px-[17px] py-[14px] sm:px-8 sm:py-[26px]">{children}</div>
      {footer && (
        <div className="flex gap-2.5 sm:gap-3 px-[17px] py-[13px] sm:px-8 sm:py-5 border-t border-slate-200 [&>*]:flex-1 [&>*]:min-w-0 max-[359px]:[&>*]:px-2 [&_svg]:shrink-0 sm:justify-end sm:[&>*]:flex-none">
          <CloseModal.Provider value={close}>{footer}</CloseModal.Provider>
        </div>
      )}
    </dialog>
  )
}
