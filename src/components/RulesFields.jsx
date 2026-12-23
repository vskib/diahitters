import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { ChoiceButton } from './ui.jsx'

const LIMITS = [15, 21, 25]
export const newRule = (text = '') => ({ key: Math.random(), text })

/**
 * Scoring and house rules inside the tournament form.
 * points is text ('' for no limit); rules is a list made with newRule().
 */
export default function RulesFields ({ points, byTwo, rules, onChange }) {
  const [custom, setCustom] = useState(points !== '' && !LIMITS.includes(Number(points)))
  const choose = value => { setCustom(false); onChange({ points_to_win: value }) }

  return (
    <>
      <div role="group" aria-label="Points to win" className="sm:col-span-6 pt-5 border-t border-line">
        <h3 className="mb-4 text-lg font-bold">Rules</h3>
        <span className="dh-label">Points to win a match</span>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-3">
          <ChoiceButton selected={!custom && points === ''} onClick={() => choose('')}>No limit</ChoiceButton>
          {LIMITS.map(n => (
            <ChoiceButton key={n} selected={!custom && points === String(n)} onClick={() => choose(String(n))}>{n} points</ChoiceButton>
          ))}
          <ChoiceButton selected={custom} onClick={() => setCustom(true)}>Other</ChoiceButton>
        </div>
        {custom && (
          <label className="block mt-3 sm:w-48">
            <span className="dh-label">Points (1 to 99)</span>
            <input type="number" min="1" max="99" required className="dh-input" value={points} onChange={e => onChange({ points_to_win: e.target.value })} />
          </label>
        )}
        {(custom || points !== '') && (
          <label className="flex items-start gap-3 mt-4 text-sm leading-[21px]">
            <input type="checkbox" checked={byTwo} onChange={e => onChange({ win_by_two: e.target.checked })} className="mt-0.5 w-[18px] h-[18px] shrink-0 accent-royal" />
            <span><b className="font-semibold">Win by 2.</b> <span className="text-muted">When the score is close, play continues past the limit until one team leads by 2.</span></span>
          </label>
        )}
      </div>

      <div role="group" aria-label="Other rules" className="sm:col-span-6 space-y-2.5">
        <span className="dh-label">Other rules (optional)</span>
        {rules.map((r, i) => (
          <div key={r.key} className="flex gap-2">
            <input className="dh-input" aria-label={`Rule ${i + 1}`} maxLength={200} value={r.text}
              placeholder={i ? '' : 'For example: 2 timeouts per team'}
              onChange={e => onChange({ rules: rules.map(x => (x.key === r.key ? { ...x, text: e.target.value } : x)) })} />
            <button type="button" aria-label={`Remove rule ${i + 1}`} className="dh-icon-btn hover:!text-red-700"
              onClick={() => onChange({ rules: rules.filter(x => x.key !== r.key) })}><Trash2 size={18} /></button>
          </div>
        ))}
        <button type="button" disabled={rules.length >= 30} onClick={() => onChange({ rules: [...rules, newRule()] })} className="dh-btn-soft w-full"><Plus size={18} /> Add rule</button>
      </div>
    </>
  )
}
