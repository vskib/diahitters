import { useState } from 'react'
import { CalendarClock, Loader2 } from '../icons.js'
import { plainError } from '../../lib/errors.js'
import { pop } from '../../lib/pop.js'
import { supabase } from '../../lib/supabaseClient.js'
import { matchCode } from '../../utils/bracket.js'
import {
  divisionLabel,
  formatDate,
  manilaDay,
  manilaInput,
  manilaToday
} from '../../utils/format.js'
import { ErrorNote, Modal, ModalCancel } from '../ui.jsx'

const message = error =>
  error.code === 'PGRST202'
    ? 'To change the schedule, open supabase-updates/10_schedule.sql, paste it into the Supabase SQL Editor and run it. Then try again.'
    : plainError(error)

function useSave(onSaved) {
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const save = async (name, args, done) => {
    setError('')
    setSaving(true)
    const { error } = await supabase.rpc(name, args)
    setSaving(false)
    if (error) setError(message(error))
    else {
      pop('clock', ...done)
      onSaved()
    }
  }
  return { error, saving, save }
}

function Footer({ form, saving, children }) {
  return (
    <>
      <ModalCancel />
      <button
        type="submit"
        form={form}
        disabled={saving}
        className="dh-btn-primary gap-2 px-3 sm:px-5 whitespace-nowrap max-[359px]:[&>svg]:hidden"
      >
        {saving ? <Loader2 size={18} className="animate-spin" /> : <CalendarClock size={18} />}{' '}
        {children}
      </button>
    </>
  )
}

export function MoveMatchModal({ match: m, onClose, onSaved }) {
  const [at, setAt] = useState(manilaInput(m.scheduled_at))
  const [court, setCourt] = useState(m.court_number || 1)
  const { error, saving, save } = useSave(onSaved)
  const submit = e => {
    e.preventDefault()
    save('move_match', { p_match: m.id, p_court: Number(court), p_at: `${at}:00+08:00` }, [
      'Match moved',
      `${matchCode(m)} is now on court ${court}`
    ])
  }
  return (
    <Modal
      title="Change court and time"
      onClose={onClose}
      footer={
        <Footer form="move-form" saving={saving}>
          Save change
        </Footer>
      }
    >
      <form id="move-form" onSubmit={submit} className="space-y-5">
        <p className="text-sm leading-[22px] text-muted">
          {divisionLabel(m.division)} division · {matchCode(m)}. The score stays as it is.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="dh-label">Time (PHT)</span>
            <input
              type="datetime-local"
              required
              className="dh-input"
              value={at}
              onChange={e => setAt(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="dh-label">Court</span>
            <input
              type="number"
              min="1"
              max="20"
              required
              className="dh-input"
              value={court}
              onChange={e => setCourt(e.target.value)}
            />
          </label>
        </div>
        <ErrorNote>{error}</ErrorNote>
      </form>
    </Modal>
  )
}

export const daysToPlay = matches =>
  [
    ...new Set(
      matches
        .filter(m => m.status === 'SCHEDULED' && m.scheduled_at)
        .map(m => manilaDay(m.scheduled_at))
    )
  ].sort()

export function RunningLateModal({ tournament, matches, onClose, onSaved }) {
  const days = daysToPlay(matches)
  const [day, setDay] = useState(days.includes(manilaToday()) ? manilaToday() : days[0])
  const [minutes, setMinutes] = useState(15)
  const { error, saving, save } = useSave(onSaved)
  const count = matches.filter(
    m => m.status === 'SCHEDULED' && m.scheduled_at && manilaDay(m.scheduled_at) === day
  ).length
  const submit = e => {
    e.preventDefault()
    save('delay_matches', { p_tournament: tournament.id, p_day: day, p_minutes: Number(minutes) }, [
      'Schedule changed',
      `${count} ${count === 1 ? 'match' : 'matches'} moved`
    ])
  }
  return (
    <Modal
      title="Running late"
      onClose={onClose}
      footer={
        <Footer form="late-form" saving={saving}>
          Move {count} {count === 1 ? 'match' : 'matches'}
        </Footer>
      }
    >
      <form id="late-form" onSubmit={submit} className="space-y-5">
        <p className="text-sm leading-[22px] text-muted">
          Moves every match in all divisions that hasn't started on this day. Other days stay the
          same.
        </p>
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="dh-label">Day</span>
            <select className="dh-input" value={day} onChange={e => setDay(e.target.value)}>
              {days.map(d => (
                <option key={d} value={d}>
                  {formatDate(d)}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="dh-label">Minutes later</span>
            <input
              type="number"
              min="1"
              max="600"
              required
              className="dh-input"
              value={minutes}
              onChange={e => setMinutes(e.target.value)}
            />
          </label>
        </div>
        <ErrorNote>{error}</ErrorNote>
      </form>
    </Modal>
  )
}
