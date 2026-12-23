import { useEffect, useRef } from 'react'
import { AlertCircle, Check, X, filled } from './icons.js'
import { photoUrl, SHOW_ATHLETE_PHOTOS } from '../lib/site.js'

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

export function StatusBadge ({ status, children }) {
  return (
    <span className={`dh-badge ${BADGES[status] || BADGES.CLOSED}`}>
      {status === 'LIVE' && <span aria-hidden="true" className="w-[7px] h-[7px] rounded-full bg-navy animate-pulse" />}
      {children || BADGE_TEXT[status] || status}
    </span>
  )
}

const TIERS = {
  A: 'bg-mist text-royal',
  B: 'bg-[#FFF5CA] text-[#765200]',
  C: 'bg-[#EBF0F7] text-[#394D6C]'
}

export function TierBadge ({ tier, large }) {
  return (
    <span className={`inline-grid place-items-center shrink-0 rounded-md font-bold ${
      large ? 'w-[29px] h-7 text-[13px]' : 'w-[26px] h-6 text-xs'} ${TIERS[tier] || 'bg-slate-100 text-muted'}`} title={tier ? undefined : 'No skill tier given'}>{tier || '–'}</span>
  )
}

/** A page's title in the arena banner, with any controls below it. `plain` is for the organizer area. */
export function PageTitle ({ children, aside, plain }) {
  if (!plain) {
    return (
      <div className="mb-4 sm:mb-7">
        <PhotoBanner className="flex items-center min-h-[104px] sm:min-h-[136px] px-5 sm:px-9 py-5 rounded-[14px]">
          <h1 className="dh-h1 min-w-0 max-w-[70%] break-words">{children}</h1>
        </PhotoBanner>
        {aside && <div className="mt-4 flex sm:justify-end">{aside}</div>}
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 mb-3 sm:mb-6">
      <h1 className="dh-h1">{children}</h1>
      {aside}
    </div>
  )
}

export function ErrorNote ({ children }) {
  if (!children) return null
  return (
    <div role="alert" className="flex items-start gap-2 rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-3 text-sm leading-[21px] text-red-800">
      <AlertCircle size={17} className="mt-0.5 shrink-0" /> <span>{children}</span>
    </div>
  )
}

export function EmptyState ({ children }) {
  return <div className="py-5 border-t border-line text-[15px] leading-6 text-muted">{children}</div>
}

/** Text input with an icon inside it. */
export function IconInput ({ icon: Icon, className = '', ...props }) {
  return (
    <span className="relative block">
      <Icon size={19} aria-hidden="true" className="absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
      <input className={`dh-input pl-10 sm:pl-11 ${className}`} {...props} />
    </span>
  )
}

/** One-of-many picker with the selected option in gold. */
export function Segmented ({ options, value, onChange, label, full }) {
  return (
    <div role="group" aria-label={label}
      className={`flex gap-[5px] w-full rounded-xl border border-line p-1 ${
        full ? 'bg-paper' : 'bg-white sm:p-[5px] sm:inline-flex sm:w-auto'}`}>
      {options.map(o => (
        <button
          key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={`flex-1 min-h-[42px] sm:min-h-[40px] rounded-lg text-sm max-[359px]:!px-1 max-[359px]:text-[13px] sm:text-[15px] whitespace-nowrap ${
            full ? 'px-2 font-bold' : 'px-3 font-semibold sm:min-w-[110px]'} ${
            value === o.value ? 'bg-gold text-ink' : 'text-ink hover:text-royal'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Outlined choice buttons; the selected one turns blue. */
export function ChoiceButton ({ selected, check, className = '', children, ...props }) {
  return (
    <button
      type="button" aria-pressed={selected}
      className={`inline-flex items-center justify-center gap-[5px] sm:gap-3 min-h-[46px] sm:min-h-[50px] px-1.5 sm:px-4 rounded-[10px] border text-[13px] max-[359px]:text-xs sm:text-[15px] font-semibold ${
        selected ? 'border-royal bg-mist ring-1 ring-inset ring-royal' : 'border-field bg-white hover:border-royal'} ${className}`}
      {...props}
    >
      {check && selected && (
        <span aria-hidden="true" className="grid max-[359px]:hidden place-items-center w-[15px] h-[15px] sm:w-[17px] sm:h-[17px] shrink-0 rounded-full bg-royal text-white">
          <Check size={12} className="[&>path]:[stroke-width:64px]" />
        </span>
      )}
      {children}
    </button>
  )
}

/** A menu icon: an outline, or solid when its section is open. */
export function NavIcon ({ icon, active, ...props }) {
  const Icon = active ? filled(icon) : icon
  return <Icon {...props} />
}

/** Icon above the label on phones, beside it on larger screens. */
export function Tabs ({ tabs, value, onChange }) {
  return (
    <div className="flex justify-between sm:justify-start gap-3 sm:gap-8 border-b border-line mb-5 sm:mb-7 overflow-x-auto">
      {tabs.map(({ value: v, label, icon }) => (
        <button
          key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}
          className={`flex flex-col sm:flex-row items-center gap-[5px] sm:gap-2.5 px-0.5 sm:px-[3px] pt-2.5 pb-1.5 sm:pt-4 sm:pb-3 border-b-4 text-[13px] leading-[19px] sm:text-base sm:leading-[23px] whitespace-nowrap ${
            value === v ? 'border-gold text-royal font-bold' : 'border-transparent text-muted font-semibold hover:text-royal'}`}
        >
          <NavIcon icon={icon} active={value === v} className="w-[18px] h-[18px] sm:w-5 sm:h-5" /> {label}
        </button>
      ))}
    </div>
  )
}

const BANNER = SHOW_ATHLETE_PHOTOS
  ? { backgroundImage: photoUrl('team'), backgroundSize: '108% auto', backgroundPosition: '50% 8%' }
  : { backgroundImage: 'url(/images/arena-banner.webp)', backgroundSize: 'auto 150%', backgroundPosition: 'right clamp(-64px, calc(40vw - 240px), 0px) top 45%' }

/** Navy banner with the arena showing through on the right. */
export function PhotoBanner ({ children, className = '' }) {
  return (
    <div
      className={`dh-banner bg-no-repeat ${className}`}
      style={{
        backgroundImage: `linear-gradient(90deg, #020f28 0%, #020f28cc 45%, transparent 75%), ${BANNER.backgroundImage}`,
        backgroundSize: `100% 100%, ${BANNER.backgroundSize}`,
        backgroundPosition: `left, ${BANNER.backgroundPosition}`
      }}
    >
      {children}
    </div>
  )
}

export function Modal ({ title, badge, onClose, children, footer, wide }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!ref.current.open) ref.current.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={e => { e.preventDefault(); onClose() }}
      className={`m-auto w-[calc(100%-2rem)] ${wide ? 'max-w-[840px]' : 'max-w-2xl'} max-h-[92dvh] overscroll-contain rounded-2xl sm:rounded-[20px] bg-white text-ink shadow-[0_16px_64px_rgba(0,19,46,.24)] backdrop:bg-arena/80`}
    >
      <div className="flex items-center justify-between gap-3 pl-[17px] pr-2 py-[9px] sm:pl-8 sm:pr-6 sm:py-[18px] border-b border-slate-200">
        <h2 className="flex items-center gap-[9px] sm:gap-3.5 dh-h2">{title} {badge}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="dh-icon-btn"><X size={22} /></button>
      </div>
      <div className="px-[17px] py-[14px] sm:px-8 sm:py-[26px]">{children}</div>
      {footer && (
        <div className="flex gap-2.5 sm:gap-3 px-[17px] py-[13px] sm:px-8 sm:py-5 border-t border-slate-200 [&>*]:flex-1 [&>*]:min-w-0 max-[359px]:[&>*]:px-2 [&_svg]:shrink-0 sm:justify-end sm:[&>*]:flex-none">{footer}</div>
      )}
    </dialog>
  )
}
