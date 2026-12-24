import { useState } from 'react'
import { Loader2, Megaphone, Trash2 } from '../icons.js'
import { plainError } from '../../lib/errors.js'
import { supabase } from '../../lib/supabaseClient.js'
import { useAnnouncements } from '../../lib/useAnnouncements.js'
import { formatDateTime } from '../../utils/format.js'
import { SkeletonRows } from '../Skeleton.jsx'
import { EmptyState, ErrorNote } from '../ui.jsx'

const MAX = 200

export default function AnnouncementsTab() {
  const { announcements, loading, missing, error: loadError, reload } = useAnnouncements()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const post = async e => {
    e.preventDefault()
    const text = message.trim()
    if (!text) return setError('Write the announcement first.')
    setSaving(true)
    const { error } = await supabase.from('announcements').insert({ message: text })
    setSaving(false)
    setError(plainError(error))
    if (!error) {
      setMessage('')
      reload()
    }
  }

  const remove = async a => {
    const { error } = await supabase.from('announcements').delete().eq('id', a.id)
    setError(plainError(error))
    reload()
  }

  if (missing) {
    return (
      <EmptyState>
        One setup step is left: open supabase-updates/9_announcements.sql, paste it into the
        Supabase SQL Editor and run it. Then reload this page.
      </EmptyState>
    )
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <form onSubmit={post} className="dh-card p-4 sm:p-6 space-y-4">
        <label className="block">
          <span className="dh-label">New announcement</span>
          <textarea
            className="dh-input min-h-[88px]"
            rows={3}
            maxLength={MAX}
            value={message}
            placeholder="Example: Game 3 moved to 2:00 PM"
            onChange={e => setMessage(e.target.value)}
          />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">
            Everyone sees it at the top of every page until you remove it. {message.length}/{MAX}
          </p>
          <button type="submit" disabled={saving} className="dh-btn-primary">
            {saving ? <Loader2 size={18} className="animate-spin" /> : <Megaphone size={18} />} Post
            announcement
          </button>
        </div>
      </form>
      <ErrorNote>{error || loadError}</ErrorNote>
      <section className="space-y-4">
        <h2 className="dh-h2">Showing now</h2>
        {loading ? (
          <SkeletonRows />
        ) : !announcements.length ? (
          <EmptyState>No announcements are showing.</EmptyState>
        ) : (
          <ul className="dh-card divide-y divide-rule">
            {announcements.map(a => (
              <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
                <div className="min-w-0">
                  <p className="font-semibold break-words">{a.message}</p>
                  <p className="text-[13px] text-muted">Posted {formatDateTime(a.created_at)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => remove(a)}
                  aria-label={`Remove: ${a.message}`}
                  className="dh-btn-outline dh-btn-sm"
                >
                  <Trash2 size={17} /> Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
