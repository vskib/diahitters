import { useCallback, useEffect, useState } from 'react'
import { FileDown, Plus, Trash2 } from '../icons.js'
import { plainError } from '../../lib/errors.js'
import { pop } from '../../lib/pop.js'
import { isMissingTable, setupStep, supabase, watchTable } from '../../lib/supabaseClient.js'
import { useSaved } from '../../lib/useLater.js'
import { formatDate, hasTeams, manilaToday, peso } from '../../utils/format.js'
import { moneyCsv, moneyTotals, playerAsTeam, refundable } from '../../utils/money.js'
import { download } from '../../utils/ticket.js'
import { ExitList, SaveIcon } from '../Motion.jsx'
import { SkeletonRows } from '../Skeleton.jsx'
import { EmptyState, ErrorNote, Segmented } from '../ui.jsx'

export default function MoneyTab({ tournaments, loading: loadingTournaments }) {
  const [picked, setPicked] = useState('')
  const [state, setState] = useState({
    teams: [],
    entries: [],
    loadedFor: null,
    error: '',
    missing: ''
  })
  const [error, setError] = useState('')
  const tournament =
    tournaments.find(t => t.id === picked) ||
    tournaments.find(t => t.status === 'ONGOING') ||
    tournaments[0]
  const id = tournament?.id
  const shuffle = Boolean(tournament && !hasTeams(tournament))

  const load = useCallback(async () => {
    if (!id) return
    const [teams, entries] = await Promise.all([
      supabase
        .from(shuffle ? 'shuffle_registrations' : 'teams')
        .select('*')
        .eq('tournament_id', id)
        .eq('payment_status', 'APPROVED')
        .order(shuffle ? 'player_name' : 'team_name'),
      supabase
        .from('money_entries')
        .select('*')
        .eq('tournament_id', id)
        .order('spent_on')
        .order('created_at')
    ])
    const missing = isMissingTable(entries.error)
      ? '17_money.sql'
      : isMissingTable(teams.error)
        ? '20_shuffle_registration.sql'
        : ''
    const problem = teams.error || (!missing && entries.error)
    setState({
      teams: (teams.data || []).map(shuffle ? playerAsTeam : t => t),
      entries: (entries.data || []).map(e => ({ ...e, team_id: e.team_id ?? e.shuffle_id })),
      loadedFor: id,
      missing,
      error: plainError(problem)
    })
  }, [id, shuffle])

  useEffect(() => {
    load()
    return watchTable(shuffle ? 'shuffle_registrations' : 'teams', load)
  }, [load, shuffle])

  if (loadingTournaments) return <SkeletonRows />
  if (!tournament) return <EmptyState>Create a tournament first.</EmptyState>
  const { teams, entries } = state
  const loading = state.loadedFor !== id
  const who = shuffle ? 'player' : 'team'
  const totals = moneyTotals(teams, entries, tournament)

  const remove = async e => {
    if (!window.confirm(`Delete "${e.note}" (${peso(e.amount)})?`)) return
    const { error } = await supabase.from('money_entries').delete().eq('id', e.id)
    if (!error) pop('trash', 'Entry deleted', `${e.note} · ${peso(e.amount)}`)
    setError(plainError(error))
    load()
  }
  const save = () => {
    const name =
      tournament.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'tournament'
    download(
      new Blob([moneyCsv(tournament, teams, entries)], { type: 'text/csv;charset=utf-8' }),
      `money-${name}.csv`
    )
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          aria-label="Tournament"
          className="dh-input !w-full sm:!w-auto max-w-full !font-semibold"
          value={id}
          onChange={e => setPicked(e.target.value)}
        >
          {tournaments.map(t => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={loading || Boolean(state.error || state.missing)}
          onClick={save}
          className="dh-btn-outline dh-btn-sm w-full sm:w-auto"
        >
          <FileDown size={18} /> Download for Excel (CSV)
        </button>
      </div>
      <ErrorNote>{state.missing ? setupStep(state.missing) : error || state.error}</ErrorNote>
      {loading ? (
        <SkeletonRows />
      ) : (
        !state.missing &&
        !state.error && (
          <>
            <dl aria-label="Totals" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {[
                [`Fees from ${teams.length} ${who}${teams.length === 1 ? '' : 's'}`, totals.fees],
                ['Refunds', totals.refunds],
                ['Expenses', totals.expenses],
                ["What's left", totals.left]
              ].map(([label, value]) => (
                <div key={label} className="dh-card min-w-0 px-4 py-3.5 sm:px-6 sm:py-[18px]">
                  <dt className="text-[13px] leading-5 font-medium text-muted">{label}</dt>
                  <dd
                    className={`mt-0.5 text-[21px] leading-[30px] sm:text-[27px] sm:leading-9 font-bold tabular-nums break-words ${value < 0 ? 'text-[#B52D2A]' : 'text-navy'}`}
                  >
                    {peso(value)}
                  </dd>
                </div>
              ))}
            </dl>
            <EntryForm key={id} {...{ tournament, teams, entries }} onSaved={load} />
            <section>
              <h2 className="dh-h2 mb-3">Refunds and expenses</h2>
              <ExitList
                key={id}
                items={entries}
                empty={
                  <EmptyState>
                    Nothing recorded yet. Fees are counted on their own when you approve a {who}.
                  </EmptyState>
                }
              >
                {e => (
                  <div className="flex items-center gap-3 pl-4 pr-2 sm:pl-6 sm:pr-4 py-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold break-words">{e.note}</p>
                      <p className="text-[13px] leading-5 text-muted break-words">
                        {[
                          e.kind === 'REFUND' ? 'Refund' : 'Expense',
                          teams.find(t => t.id === e.team_id)?.team_name,
                          formatDate(e.spent_on)
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <b className="shrink-0 tabular-nums">{peso(e.amount)}</b>
                    <button
                      type="button"
                      onClick={() => remove(e)}
                      aria-label={`Delete ${e.note}`}
                      className="dh-icon-btn hover:!text-red-700"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                )}
              </ExitList>
            </section>
          </>
        )
      )}
    </div>
  )
}

function EntryForm({ tournament, teams, entries, onSaved }) {
  const empty = { amount: '', note: '', team_id: '' }
  const [kind, setKind] = useState('EXPENSE')
  const [form, setForm] = useState({ ...empty, spent_on: manilaToday() })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, showSaved] = useSaved()
  const set = name => e => setForm(f => ({ ...f, [name]: e.target.value }))
  const refund = kind === 'REFUND'
  const shuffle = !hasTeams(tournament)
  const who = shuffle ? 'player' : 'team'
  const team = refund && teams.find(t => t.id === form.team_id)
  const most = team ? refundable(team, entries, tournament) : undefined

  const submit = async e => {
    e.preventDefault()
    if (team && Number(form.amount) > most)
      return setError(`${team.team_name} can get back ${peso(most)} at most.`)
    setSaving(true)
    const { error } = await supabase.from('money_entries').insert({
      tournament_id: tournament.id,
      kind,
      amount: Number(form.amount),
      note: form.note.trim(),
      spent_on: form.spent_on,
      ...(team && { [shuffle ? 'shuffle_id' : 'team_id']: team.id })
    })
    setSaving(false)
    setError(plainError(error))
    if (error) return
    setForm(f => ({ ...f, ...empty }))
    showSaved()
    pop('coin', refund ? 'Refund added' : 'Expense added', peso(form.amount))
    onSaved()
  }

  return (
    <form onSubmit={submit} className="dh-card p-4 sm:p-6 space-y-4">
      <Segmented
        full
        label="Type"
        value={kind}
        onChange={setKind}
        options={[
          { value: 'EXPENSE', label: 'Expense' },
          { value: 'REFUND', label: 'Refund' }
        ]}
      />
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {refund && (
          <label className="block">
            <span className="dh-label">{shuffle ? 'Player' : 'Team'}</span>
            <select required className="dh-input" value={form.team_id} onChange={set('team_id')}>
              <option value="">
                {teams.length ? `Choose a ${who}` : `No approved ${who}s yet`}
              </option>
              {teams.map(t => (
                <option key={t.id} value={t.id}>
                  {t.team_name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className={`block ${refund ? '' : 'lg:col-span-2'}`}>
          <span className="dh-label">{refund ? 'Reason' : 'What for'}</span>
          <input
            required
            pattern=".*\S.*"
            maxLength={120}
            className="dh-input"
            placeholder={refund ? 'Withdrew before the event' : 'Court rental'}
            value={form.note}
            onChange={set('note')}
          />
        </label>
        <label className="block">
          <span className="dh-label">Amount (₱)</span>
          <input
            required
            type="number"
            min="0.01"
            max="99999999"
            step="0.01"
            className="dh-input"
            value={form.amount}
            onChange={set('amount')}
          />
        </label>
        <label className="block">
          <span className="dh-label">Date</span>
          <input
            required
            type="date"
            className="dh-input"
            value={form.spent_on}
            onChange={set('spent_on')}
          />
        </label>
      </div>
      <ErrorNote>{error}</ErrorNote>
      <button type="submit" disabled={saving} className="dh-btn-primary w-full sm:w-auto">
        <SaveIcon icon={Plus} {...{ saving, saved }} /> Add {refund ? 'refund' : 'expense'}
      </button>
    </form>
  )
}
