import { useState } from 'react'
import { Flag, Loader2 } from './icons.js'
import { plainError } from '../lib/errors.js'
import { pop } from '../lib/pop.js'
import { isMissingFunction, setupStep, supabase } from '../lib/supabaseClient.js'
import { ChoiceButton, ErrorNote, Modal, ModalCancel } from './ui.jsx'

export default function ForfeitModal({ match: m, onClose, onSaved }) {
  const [loser, setLoser] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const teams = [
    [m.team_a_id, m.team_a],
    [m.team_b_id, m.team_b]
  ].map(([id, team]) => ({ id, name: team?.team_name || 'Unnamed team' }))
  const winner = loser && teams.find(t => t.id !== loser)

  const save = async () => {
    setSaving(true)
    const { error } = await supabase.rpc('forfeit_match', { p_match: m.id, p_team: loser })
    setSaving(false)
    if (error)
      return setError(isMissingFunction(error) ? setupStep('16_forfeits.sql') : plainError(error))
    pop('flag', 'Forfeit recorded', `${winner.name} wins`)
    onSaved()
  }

  return (
    <Modal
      title="Forfeit match"
      onClose={onClose}
      footer={
        <>
          <ModalCancel />
          <button type="button" disabled={!loser || saving} onClick={save} className="dh-btn-red">
            {saving ? <Loader2 size={18} className="animate-spin" /> : <Flag size={18} />} Record
            forfeit
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div role="group" aria-label="Team that forfeits">
          <span className="dh-label">Which team didn't show up or can't go on?</span>
          <div className="grid sm:grid-cols-2 gap-3">
            {teams.map(t => (
              <ChoiceButton
                key={t.id}
                check
                selected={loser === t.id}
                onClick={() => setLoser(t.id)}
                className="py-2 break-words min-w-0"
              >
                {t.name}
              </ChoiceButton>
            ))}
          </div>
        </div>
        <p className="text-sm leading-[22px] text-muted">
          {winner ? (
            <>
              <b className="font-semibold text-ink">{winner.name}</b> wins by forfeit.{' '}
            </>
          ) : (
            ''
          )}
          Points already played stay on the board. You can reopen the match if this was a mistake.
        </p>
        <ErrorNote>{error}</ErrorNote>
      </div>
    </Modal>
  )
}
