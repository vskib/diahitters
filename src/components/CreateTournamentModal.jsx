import { useState } from 'react'
import { Loader2, Save } from 'lucide-react'
import { supabase } from '../lib/supabaseClient.js'
import { DIVISIONS, divisionLabel, MAX_PLAYERS, MIN_PLAYERS, TOURNAMENT_TYPES } from '../utils/format.js'
import RulesFields, { newRule } from './RulesFields.jsx'
import { ChoiceButton, ErrorNote, Modal } from './ui.jsx'

export const FORMATS = ['Single Elimination', 'Double Elimination', 'Round Robin + Knockout']
export const STATUSES = ['OPEN', 'CLOSED', 'ONGOING', 'COMPLETED']

/** Creates a tournament, or edits the one passed in. */
export default function CreateTournamentModal ({ tournament, onClose, onSaved }) {
  const [form, setForm] = useState({
    type: tournament?.type || 'REGULAR',
    name: tournament?.name || '',
    date: tournament?.date || '',
    start_time: tournament?.start_time?.slice(0, 5) || '',
    end_date: tournament?.end_date || '',
    registration_closes: tournament?.registration_closes || '',
    venue: tournament?.venue || '',
    divisions: tournament?.divisions || DIVISIONS,
    max_teams_per_division: tournament?.max_teams_per_division ?? 16,
    max_players_per_team: tournament?.max_players_per_team ?? MAX_PLAYERS,
    registration_fee: tournament?.registration_fee ?? '',
    format: tournament?.format || FORMATS[0],
    status: tournament?.status || 'OPEN',
    points_to_win: tournament?.points_to_win ? String(tournament.points_to_win) : '',
    win_by_two: tournament?.win_by_two ?? true,
    best_of: tournament?.best_of ?? 1,
    third_set_points: tournament?.third_set_points ?? 15,
    rules: (tournament?.rules || []).map(newRule)
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const field = (name, props) => ({
    className: 'dh-input', value: form[name],
    onChange: e => setForm(f => ({ ...f, [name]: e.target.value })), ...props
  })
  const toggle = d => setForm(f => ({
    ...f, divisions: DIVISIONS.filter(x => (x === d ? !f.divisions.includes(d) : f.divisions.includes(x)))
  }))

  const isShuffle = form.type === 'SHUFFLE'
  const isOneDay = form.type !== 'REGULAR'

  const save = async e => {
    e.preventDefault()
    if (!form.name.trim()) return setError('Give the tournament a name.')
    if (!form.divisions.length) return setError('Choose at least one division.')
    if (!isOneDay && form.end_date && form.end_date < form.date) return setError('The last day is before the first day.')
    setError('')
    setSaving(true)
    const row = {
      ...form,
      name: form.name.trim(),
      venue: form.venue.trim() || null,
      date: form.date || null,
      end_date: (!isOneDay && form.end_date) || null,
      registration_closes: form.registration_closes || null,
      max_teams_per_division: Number(form.max_teams_per_division),
      registration_fee: Number(form.registration_fee),
      start_time: form.start_time || null,
      max_players_per_team: Number(form.max_players_per_team),
      points_to_win: form.points_to_win ? Number(form.points_to_win) : null,
      third_set_points: Number(form.third_set_points) || 15,
      rules: form.rules.map(r => r.text.trim()).filter(Boolean)
    }
    // These columns come from files 3 to 5 and 13 in supabase-updates. Leave them out while they are unused,
    // so tournaments can still be saved before that file has been run.
    if (tournament?.type === undefined && row.type === 'REGULAR') delete row.type
    if (tournament?.rules === undefined && !row.points_to_win && !row.rules.length) {
      delete row.points_to_win
      delete row.win_by_two
      delete row.rules
    }
    if (tournament?.best_of === undefined && row.best_of === 1) {
      delete row.best_of
      delete row.third_set_points
    }
    if (!row.start_time && !tournament?.start_time) delete row.start_time
    if (row.max_players_per_team === (tournament?.max_players_per_team ?? MAX_PLAYERS)) delete row.max_players_per_team
    const { error } = tournament
      ? await supabase.from('tournaments').update(row).eq('id', tournament.id)
      : await supabase.from('tournaments').insert(row)
    setSaving(false)
    if (error?.code === 'PGRST204') {
      return setError('One setup step is left: run files 3, 4, 5 and 13 from the supabase-updates folder in the Supabase SQL Editor, then save again.')
    }
    if (error) return setError(error.message)
    onSaved()
  }

  return (
    <Modal
      title={tournament ? 'Edit tournament' : 'Create tournament'} onClose={onClose}
      footer={<>
        <button type="button" onClick={onClose} className="dh-btn-outline !text-ink">Cancel</button>
        <button type="submit" form="tournament-form" disabled={saving} className="dh-btn-primary">
          {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
          {tournament ? 'Save changes' : 'Create tournament'}
        </button>
      </>}
    >
      <form id="tournament-form" onSubmit={save} className="grid sm:grid-cols-6 gap-[17px] sm:gap-5">
        <div role="group" aria-label="Type" className="sm:col-span-6">
          <span className="dh-label">Type</span>
          <div className="grid sm:grid-cols-3 gap-[7px] sm:gap-3">
            {TOURNAMENT_TYPES.map(t => (
              <ChoiceButton key={t.value} check selected={form.type === t.value} onClick={() => setForm(f => ({ ...f, type: t.value }))}>{t.label}</ChoiceButton>
            ))}
          </div>
          <p className="mt-2 text-[13px] leading-[18px] text-muted">{TOURNAMENT_TYPES.find(t => t.value === form.type).help}</p>
        </div>
        <label className="block sm:col-span-6">
          <span className="dh-label">Tournament name</span>
          <input {...field('name', { required: true, maxLength: 80, placeholder: 'Diamond Open Manila 2027' })} />
        </label>
        <label className="block sm:col-span-3"><span className="dh-label">Date of the game</span><input {...field('date', { type: 'date', required: true })} /></label>
        <label className="block sm:col-span-3"><span className="dh-label">Start time (PHT, optional)</span><input {...field('start_time', { type: 'time' })} /></label>
        {!isOneDay && (
          <label className="block sm:col-span-3"><span className="dh-label">Last day (optional)</span><input {...field('end_date', { type: 'date', min: form.date })} /></label>
        )}
        {!isShuffle && (
          <label className="block sm:col-span-3"><span className="dh-label">Registration closes (optional)</span><input {...field('registration_closes', { type: 'date' })} /></label>
        )}
        <label className="block sm:col-span-6"><span className="dh-label">Venue</span><input {...field('venue', { maxLength: 120 })} /></label>
        {!isShuffle && (
          <div role="group" aria-label="Divisions" className="sm:col-span-6">
            <span className="dh-label">Divisions</span>
            <div className="grid grid-cols-3 gap-[7px] sm:gap-3">
              {DIVISIONS.map(d => (
                <ChoiceButton key={d} check selected={form.divisions.includes(d)} onClick={() => toggle(d)}>
                  {divisionLabel(d)}
                </ChoiceButton>
              ))}
            </div>
          </div>
        )}
        {!isShuffle && (
          <label className="block sm:col-span-2">
            <span className="dh-label">Max teams per division</span>
            <input {...field('max_teams_per_division', { type: 'number', min: 2, max: 64, required: true })} />
          </label>
        )}
        {!isShuffle && (
          <label className="block sm:col-span-2">
            <span className="dh-label">Max players per team</span>
            <input {...field('max_players_per_team', { type: 'number', min: MIN_PLAYERS, max: MAX_PLAYERS, required: true })} />
          </label>
        )}
        <label className="block sm:col-span-2">
          <span className="dh-label">{isShuffle ? 'Fee per player (₱)' : 'Registration fee (₱)'}</span>
          <input {...field('registration_fee', { type: 'number', min: 0, step: '0.01', required: true })} />
        </label>
        {!isShuffle && (
          <label className="block sm:col-span-3">
            <span className="dh-label">Format</span>
            <select {...field('format')}>{FORMATS.map(f => <option key={f}>{f}</option>)}</select>
          </label>
        )}
        <label className="block sm:col-span-3">
          <span className="dh-label">Status</span>
          <select {...field('status')}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select>
        </label>
        <RulesFields points={form.points_to_win} byTwo={form.win_by_two} bestOf={form.best_of} thirdSet={form.third_set_points} rules={form.rules} onChange={patch => setForm(f => ({ ...f, ...patch }))} />
        {error && <div className="sm:col-span-6"><ErrorNote>{error}</ErrorNote></div>}
      </form>
    </Modal>
  )
}
