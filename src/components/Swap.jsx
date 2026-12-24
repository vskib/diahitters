import { Check, Copy } from './icons.js'

/** The copy icon, which turns into a check once `copied` is true. */
export function CopyIcon({ copied, size }) {
  return (
    <span className="t-icon-swap" aria-hidden="true">
      <Copy size={size} data-hidden={copied ? '' : undefined} />
      <Check size={size} data-hidden={copied ? undefined : ''} />
    </span>
  )
}

/** A check that draws itself when `play` turns true. */
export function SuccessCheck({ size, play = true, className = '' }) {
  return (
    <span
      className={`t-success-check ${className}`}
      data-state={play ? 'in' : 'wait'}
      aria-hidden="true"
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="block"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="M7.5 12.5l3 3 6-6.5" pathLength="1" />
      </svg>
    </span>
  )
}
