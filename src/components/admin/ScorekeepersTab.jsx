import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Trash2, UserPlus } from '../icons.js'
import { plainError } from '../../lib/errors.js'
import { pop } from '../../lib/pop.js'
import { isMissingFunction, supabase } from '../../lib/supabaseClient.js'
import { useSaved } from '../../lib/useLater.js'
import { ExitList, SaveIcon } from '../Motion.jsx'
import { SkeletonRows } from '../Skeleton.jsx'
import { EmptyState, ErrorNote } from '../ui.jsx'

export default function ScorekeepersTab() {
  const [people, setPeople] = useState(null)
  const [email, setEmail] = useState('')
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const [saved, showSaved] = useSaved()

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('list_scorekeepers')
    if (error) setError(error)
    setPeople(data || [])
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const change = async (name, args, done) => {
    setSaving(true)
    const { error } = await supabase.rpc(name, args)
    if (!error) pop(...done)
    setError(error)
    await load()
    setSaving(false)
    return !error
  }
  const add = async e => {
    e.preventDefault()
    const done = ['person', 'Scorekeeper added', email]
    if (await change('add_scorekeeper', { p_email: email }, done)) {
      setEmail('')
      showSaved()
    }
  }

  if (isMissingFunction(error))
    return (
      <EmptyState>
        {
          'Two setup steps are left: run supabase-updates/13_sets.sql and then 14_scorekeepers.sql in the Supabase SQL Editor. Then reload this page.'
        }
      </EmptyState>
    )

  return (
    <div className="space-y-6 sm:space-y-8">
      <form onSubmit={add} className="dh-card p-4 sm:p-6 space-y-4">
        <label className="block">
          <span className="dh-label">Email of the scorekeeper's account</span>
          <input
            type="email"
            required
            autoComplete="off"
            className="dh-input"
            value={email}
            onChange={e => setEmail(e.target.value)}
          />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex-1 min-w-[240px] text-sm leading-[21px] text-muted">
            Create the account first in Supabase, under Authentication &gt; Users. Scorekeepers can
            start, score and finish matches. They can't see payments, phone numbers or rosters.
          </p>
          <button type="submit" disabled={saving} className="dh-btn-primary">
            <SaveIcon icon={UserPlus} {...{ saving, saved }} /> Add scorekeeper
          </button>
        </div>
      </form>
      <ErrorNote>{plainError(error)}</ErrorNote>
      <section className="space-y-4">
        <h2 className="dh-h2">Scorekeepers</h2>
        {!people ? (
          <SkeletonRows count={2} />
        ) : (
          <ExitList
            items={people}
            itemKey="user_id"
            empty={<EmptyState>No scorekeepers yet. Admins can always keep score.</EmptyState>}
          >
            {p => (
              <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
                <span className="min-w-0 break-all font-semibold">{p.email}</span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    change('remove_scorekeeper', { p_user: p.user_id }, [
                      'trash',
                      'Scorekeeper removed',
                      p.email
                    ])
                  }
                  aria-label={`Remove ${p.email}`}
                  className="dh-btn-outline dh-btn-sm"
                >
                  <Trash2 size={17} /> Remove
                </button>
              </div>
            )}
          </ExitList>
        )}
        <p className="text-sm text-muted">
          They sign in from the same page as you and go straight to scoring.{' '}
          <Link to="/score" className="dh-link min-h-[44px]">
            Open the scoring page
          </Link>
        </p>
      </section>
    </div>
  )
}
