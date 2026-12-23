import { ChevronDown } from './icons.js'
import { scoringText } from '../utils/scoring.js'

/** The tournament's rules for players and viewers. Shows nothing when there are none. */
export default function TournamentRules ({ tournament: t, className = '' }) {
  const rules = [scoringText(t), ...(t.rules || [])].filter(Boolean)
  if (!rules.length) return null
  return (
    <details open className={`border-y border-line group ${className}`}>
      <summary className="flex items-center gap-2.5 min-h-[48px] cursor-pointer list-none [&::-webkit-details-marker]:hidden font-semibold">
        <span className="flex-1">Rules</span>
        <ChevronDown size={18} className="text-royal transition-transform group-open:rotate-180" />
      </summary>
      <ol className="pb-4 pl-5 list-decimal space-y-1.5 text-sm leading-[22px] text-muted marker:font-semibold marker:text-royal">
        {rules.map((rule, i) => <li key={i} className="break-words">{rule}</li>)}
      </ol>
    </details>
  )
}
