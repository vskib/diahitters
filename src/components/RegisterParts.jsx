import { Link } from 'react-router-dom'
import { Check } from './icons.js'
import { divisionLabel, formatDate, hasTeams, typeLabel } from '../utils/format.js'

export function Stepper({ step, labels }) {
  return (
    <ol className="flex items-center gap-[7px] sm:gap-4 px-4 sm:px-8 py-[9px] sm:py-6 border-b border-line text-xs sm:text-[15px] sm:leading-[22px]">
      {labels.map((label, i) => {
        const n = i + 1
        const done = n < step
        const current = n === step
        return (
          <li
            key={label}
            aria-current={current ? 'step' : undefined}
            className={`flex items-center gap-[5px] sm:gap-2.5 min-h-[44px] sm:min-h-0 ${i < labels.length - 1 ? 'flex-1' : ''}`}
          >
            <span
              className={`grid place-items-center w-6 h-6 sm:w-8 sm:h-8 shrink-0 rounded-full text-xs sm:text-sm font-bold ${
                done ? 'bg-royal text-white' : current ? 'bg-gold' : 'bg-[#E9EFF6] text-muted'
              }`}
            >
              {done ? (
                <Check aria-label="Done" className="w-[15px] h-[15px] sm:w-[18px] sm:h-[18px]" />
              ) : (
                n
              )}
            </span>
            <span
              className={`whitespace-nowrap ${current ? '' : 'max-[359px]:sr-only'} ${done ? 'text-royal font-semibold' : current ? 'font-bold' : 'text-[#52637A] font-semibold'}`}
            >
              {label}
            </span>
            {i < labels.length - 1 && (
              <span
                aria-hidden="true"
                className={`flex-1 h-0.5 ml-0.5 sm:ml-1.5 rounded ${done ? 'bg-royal' : 'bg-[#E0E8F1]'}`}
              />
            )}
          </li>
        )
      })}
    </ol>
  )
}

export function StepTitle({ title, children, aside }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h2 className="text-[21px] leading-[27px] sm:text-2xl font-bold">{title}</h2>
        <p className="mt-[5px] sm:mt-1.5 text-sm leading-5 sm:leading-[22px] text-muted">
          {children}
        </p>
      </div>
      {aside}
    </div>
  )
}

export function Agreement({ agreed, setAgreed, solo }) {
  return (
    <label className="flex items-start gap-3 text-sm leading-[21px] text-muted">
      <input
        type="checkbox"
        checked={agreed}
        onChange={e => setAgreed(e.target.checked)}
        className="mt-0.5 w-[18px] h-[18px] shrink-0 accent-royal"
      />
      <span>
        {solo
          ? "I'm 18 or older, or I have a parent or guardian's consent."
          : "I have every player's permission to submit their details, and a parent or guardian's consent for anyone under 18."}{' '}
        I agree to the{' '}
        <Link to="/terms" target="_blank" className="font-semibold text-royal underline">
          terms
        </Link>{' '}
        and{' '}
        <Link to="/privacy" target="_blank" className="font-semibold text-royal underline">
          privacy notice
        </Link>
        .
      </span>
    </label>
  )
}

export function TournamentSelect({ tournament, tournaments, onChange }) {
  if (tournaments.length < 2) return null
  return (
    <label className="block">
      <span className="dh-label">Tournament</span>
      <select className="dh-input" value={tournament.id} onChange={e => onChange(e.target.value)}>
        {tournaments.map(t => (
          <option key={t.id} value={t.id}>
            {t.name} · {hasTeams(t) ? t.divisions.map(divisionLabel).join(', ') : typeLabel(t)} ·{' '}
            {formatDate(t.date)}
          </option>
        ))}
      </select>
    </label>
  )
}
