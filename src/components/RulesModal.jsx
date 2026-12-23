import { useState } from 'react'
import { Loader2, Plus, Save, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabaseClient.js'
import { ChoiceButton, ErrorNote, Modal } from './ui.jsx'

const LIMITS = [15, 21, 25]
const newRule = (text = '') => ({ key: Math.random(), text })

/** Scoring and house rules of one tournament. */
export default function RulesModal ({ tournament: t, onClose, onSaved }) {
  const [limit, setLimit] = useState(t.points_to_win ? String(t.points_to_win) : '')
  const [limited, setLimited] = useState(Boolean(t.points_to_win))
  const [byTwo, setByTwo] = useState(t.win_by_two ?? true)
  const [rules, setRules] = useState(() => (t.rules?.length ? t.rules : ['']).map(newRule))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const save = async e => {
    e.preventDefault()
    const points = limited ? Number(limit) : null
    if (limited && !(Number.isInteger(points) && points >= 1 && points <= 99)) return setError('Enter the points needed to win, from 1 to 99.')
    setError('')
    setSaving(true)
    const { error } = await supabase.from('tournaments').update({
      points_to_win: points, win_by_two: byTwo, rules: rules.map(r => r.text.trim()).filter(Boolean)
    }).eq('id', t.id)
    setSaving(false)
    if (error) {
      return setError(error.code === 'PGRST204'
        ? 'One setup step is left: run SUPABASE_RULES.sql in the Supabase SQL Editor, then save again.' : error.message)
    }
    onSaved()
  }

  return (
    <Modal title="Tournament rules" onClose={onClose}
      footer={<>
        <button type="button" onClick={onClose} className="dh-btn-outline !text-ink">Cancel</button>
        <button type="submit" form="rules-form" disabled={saving} className="dh-btn-primary">
          {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />} Save rules
        </button>
      </>}
    >
      <form id="rules-form" onSubmit={save} noValidate className="space-y-6">
        <p className="text-sm font-semibold text-muted break-words">{t.name}</p>

        <div role="group" aria-label="Points to win" className="space-y-3">
          <span className="dh-label">Points to win a match</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
            <ChoiceButton check selected={!limited} onClick={() => setLimited(false)}>No limit</ChoiceButton>
            {LIMITS.map(n => (
              <ChoiceButton key={n} check selected={limited && limit === String(n)} onClick={() => { setLimited(true); setLimit(String(n)) }}>{n} points</ChoiceButton>
            ))}
          </div>
          <label className="flex items-center gap-3 text-sm font-medium">
            Or another number
            <input type="number" min="1" max="99" className="dh-input !w-24" value={limited ? limit : ''}
              onChange={e => { setLimit(e.target.value); setLimited(e.target.value !== '') }} />
          </label>
          {limited && (
            <label className="flex items-start gap-3 text-sm leading-[21px]">
              <input type="checkbox" checked={byTwo} onChange={e => setByTwo(e.target.checked)} className="mt-0.5 w-[18px] h-[18px] shrink-0 accent-royal" />
              <span><b className="font-semibold">Win by 2.</b> <span className="text-muted">When both teams are close, play continues past the limit until one leads by 2.</span></span>
            </label>
          )}
        </div>

        <div role="group" aria-label="Other rules" className="space-y-2.5">
          <span className="dh-label">Other rules</span>
          {rules.map((r, i) => (
            <div key={r.key} className="flex gap-2">
              <input className="dh-input" aria-label={`Rule ${i + 1}`} maxLength={200} value={r.text}
                placeholder={i ? '' : 'For example: 2 timeouts per team'}
                onChange={e => setRules(list => list.map(x => (x.key === r.key ? { ...x, text: e.target.value } : x)))} />
              <button type="button" aria-label={`Remove rule ${i + 1}`} className="dh-icon-btn hover:!text-red-700"
                onClick={() => setRules(list => list.filter(x => x.key !== r.key))}><Trash2 size={18} /></button>
            </div>
          ))}
          <button type="button" disabled={rules.length >= 30} onClick={() => setRules(list => [...list, newRule()])} className="dh-btn-soft w-full"><Plus size={18} /> Add rule</button>
        </div>
        <ErrorNote>{error}</ErrorNote>
      </form>
    </Modal>
  )
}
