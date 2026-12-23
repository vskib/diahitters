import { useState } from 'react'
import { Loader2, Save } from 'lucide-react'
import { supabase } from '../lib/supabaseClient.js'
import { DIVISIONS, divisionLabel, MAX_PLAYERS, MIN_PLAYERS } from '../utils/format.js'
import { ChoiceButton, ErrorNote, Modal } from './ui.jsx'

export const FORMATS = ['Single Elimination', 'Double Elimination', 'Round Robin + Knockout']
export const STATUSES = ['OPEN', 'CLOSED', 'ONGOING', 'COMPLETED']

/** Creates a tournament, or edits the one passed in. */
export default function CreateTournamentModal ({ tournament, onClose, onSaved }) {
  const [form, setForm] = useState({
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
    status: tournament?.status || 'OPEN'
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

  const save = async e => {
    e.preventDefault()
    if (!form.name.trim()) return setError('Give the tournament a name.')
    if (!form.divisions.length) return setError('Choose at least one division.')
    if (form.end_date && form.end_date < form.date) return setError('The last day is before the first day.')
    setError('')
    setSaving(true)
    const row = {
      ...form,
      name: form.name.trim(),
      venue: form.venue.trim() || null,
      date: form.date || null,
      end_date: form.end_date || null,
      registration_closes: form.registration_closes || null,
      max_teams_per_division: Number(form.max_teams_per_division),
      registration_fee: Number(form.registration_fee),
      start_time: form.start_time || null,
      max_players_per_team: Number(form.max_players_per_team)
    }
    // These two columns come from SUPABASE_TOURNAMENT_OPTIONS.sql. Leave them out while they are unused,
    // so tournaments can still be saved before that file has been run.
    if (!row.start_time && !tournament?.start_time) delete row.start_time
    if (row.max_players_per_team === (tournament?.max_players_per_team ?? MAX_PLAYERS)) delete row.max_players_per_team
    const { error } = tournament
      ? await supabase.from('tournaments').update(row).eq('id', tournament.id)
      : await supabase.from('tournaments').insert(row)
    setSaving(false)
    if (error?.code === 'PGRST204') return setError('One setup step is left: run SUPABASE_TOURNAMENT_OPTIONS.sql in the Supabase SQL Editor, then save again. To save without it, clear the start time and set the player limit back to 20.')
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
        <label className="block sm:col-span-6">
          <span className="dh-label">Tournament name</span>
          <input {...field('name', { required: true, maxLength: 80, placeholder: 'Diamond Open Manila 2027' })} />
        </label>
        <label className="block sm:col-span-3"><span className="dh-label">Date of the game</span><input {...field('date', { type: 'date', required: true })} /></label>
        <label className="block sm:col-span-3"><span className="dh-label">Start time (PHT, optional)</span><input {...field('start_time', { type: 'time' })} /></label>
        <label className="block sm:col-span-3"><span className="dh-label">Last day (optional)</span><input {...field('end_date', { type: 'date', min: form.date })} /></label>
        <label className="block sm:col-span-3"><span className="dh-label">Registration closes (optional)</span><input {...field('registration_closes', { type: 'date' })} /></label>
        <label className="block sm:col-span-6"><span className="dh-label">Venue</span><input {...field('venue', { maxLength: 120 })} /></label>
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
        <label className="block sm:col-span-2">
          <span className="dh-label">Max teams per division</span>
          <input {...field('max_teams_per_division', { type: 'number', min: 2, max: 64, required: true })} />
        </label>
        <label className="block sm:col-span-2">
          <span className="dh-label">Max players per team</span>
          <input {...field('max_players_per_team', { type: 'number', min: MIN_PLAYERS, max: MAX_PLAYERS, required: true })} />
        </label>
        <label className="block sm:col-span-2">
          <span className="dh-label">Registration fee (₱)</span>
          <input {...field('registration_fee', { type: 'number', min: 0, step: '0.01', required: true })} />
        </label>
        <label className="block sm:col-span-3">
          <span className="dh-label">Format</span>
          <select {...field('format')}>{FORMATS.map(f => <option key={f}>{f}</option>)}</select>
        </label>
        <label className="block sm:col-span-3">
          <span className="dh-label">Status</span>
          <select {...field('status')}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select>
        </label>
        {error && <div className="sm:col-span-6"><ErrorNote>{error}</ErrorNote></div>}
      </form>
    </Modal>
  )
}
