import { ChevronDown, ClipboardList } from 'lucide-react'
import { scoringText } from '../utils/scoring.js'

/** The tournament's rules for players and viewers. Shows nothing when there are none. */
export default function TournamentRules ({ tournament: t, className = '' }) {
  const rules = [scoringText(t), ...(t.rules || [])].filter(Boolean)
  if (!rules.length) return null
  return (
    <details open className={`dh-card group ${className}`}>
      <summary className="flex items-center gap-2.5 min-h-[48px] px-[17px] sm:px-6 cursor-pointer list-none [&::-webkit-details-marker]:hidden font-semibold">
        <ClipboardList size={20} className="shrink-0 text-royal" /> <span className="flex-1">Rules</span>
        <ChevronDown size={18} className="text-royal transition-transform group-open:rotate-180" />
      </summary>
      <ol className="px-[17px] sm:px-6 pb-4 pl-9 sm:pl-11 list-decimal space-y-1.5 text-sm leading-[22px] text-muted marker:font-semibold marker:text-royal">
        {rules.map((rule, i) => <li key={i} className="break-words">{rule}</li>)}
      </ol>
    </details>
  )
}
