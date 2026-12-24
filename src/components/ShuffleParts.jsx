import { useState } from 'react'
import {
  ArrowDown,
  ArrowLeftRight,
  Clock,
  Lock,
  LockOpen,
  RotateCcw,
  Shirt,
  Shuffle,
  SlidersHorizontal,
  Trash2,
  Trophy,
  User,
  UserPlus
} from './icons.js'
import { supabase } from '../lib/supabaseClient.js'
import { teamSkill } from '../utils/shuffleAlgorithm.js'
import { teamName } from '../utils/shuffleTeam.js'
import { peso, POSITIONS } from '../utils/format.js'
import { TIER_OPTIONS } from './ShuffleForm.jsx'
import { SkeletonRows } from './Skeleton.jsx'
import { EmptyState, IconInput, Segmented, StatusBadge, TierBadge } from './ui.jsx'

const SIZES = [6, 4, 2].map(n => ({ value: n, label: `${n}v${n}` }))
const MODES = [
  { value: 'random', label: 'Pure Random', help: 'Draw players without restrictions.' },
  { value: 'position', label: 'Position-Balanced', help: 'Spread positions across the teams.' },
  { value: 'skill', label: 'Skill-Balanced', help: 'Distribute skill tiers as evenly as possible.' }
]
const CARD_TITLE = 'text-xl leading-[27px] sm:text-[22px] sm:leading-[29px] font-bold'
const POOL_TH =
  'px-[3px] py-2.5 text-left text-xs leading-[18px] font-semibold text-muted whitespace-nowrap'

/** For organizers: adds someone at the venue, and records their cash if they paid. */
export function AddPlayer({ run, event }) {
  const [name, setName] = useState('')
  const [position, setPosition] = useState('Setter')
  const [tier, setTier] = useState('')
  const [paid, setPaid] = useState(false)
  const fee = Number(event?.registration_fee || 0)
  const [saving, setSaving] = useState(false)

  const submit = async e => {
    e.preventDefault()
    if (!name.trim()) return
    setSaving(true)
    const player = {
      player_name: name.trim(),
      position,
      skill_tier: tier || null,
      ...(event && { tournament_id: event.id })
    }
    const ok = await run(
      fee && paid
        ? supabase
            .from('shuffle_registrations')
            .insert({ ...player, payment_method: 'Cash', payment_status: 'APPROVED' })
        : supabase.from('shuffle_players').insert(player),
      ['person', 'Player added', player.player_name]
    )
    setSaving(false)
    if (ok) {
      setName('')
      setTier('')
      setPaid(false)
    }
  }

  return (
    <form onSubmit={submit} className="dh-card min-w-0 px-4 py-[18px] sm:p-6">
      <h2 className={`${CARD_TITLE} mb-[17px] sm:mb-5`}>Add a player</h2>
      <div className="grid grid-cols-2 xl:grid-cols-[minmax(0,1fr)_165px_210px_auto] gap-x-3 gap-y-3.5 sm:gap-3.5 items-end">
        <label className="block col-span-2 xl:col-span-1">
          <span className="dh-label">Name</span>
          <IconInput
            icon={User}
            required
            maxLength={60}
            value={name}
            onChange={e => setName(e.target.value)}
          />
        </label>
        <label className="block max-[359px]:col-span-2">
          <span className="dh-label">Position</span>
          <select className="dh-input" value={position} onChange={e => setPosition(e.target.value)}>
            {POSITIONS.map(p => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <div className="max-[359px]:col-span-2">
          <span className="dh-label whitespace-nowrap">Skill (optional)</span>
          <Segmented
            full
            label="Skill tier"
            value={tier}
            onChange={setTier}
            options={TIER_OPTIONS}
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="dh-btn-primary col-span-2 xl:col-span-1 gap-[9px] xl:px-[19px] whitespace-nowrap"
        >
          <UserPlus size={19} /> Add player
        </button>
      </div>
      {fee > 0 && (
        <label className="mt-3.5 flex items-center gap-3 min-h-[44px] text-sm font-medium">
          <input
            type="checkbox"
            checked={paid}
            onChange={e => setPaid(e.target.checked)}
            className="w-[18px] h-[18px] shrink-0 accent-royal"
          />
          Paid {peso(fee)} in cash (counts in the Money Report)
        </label>
      )}
    </form>
  )
}

export function PlayerPool({ players, present, run, isAdmin, loading }) {
  if (loading) return <SkeletonRows count={6} />
  const half = Math.ceil(players.length / 2)
  const columns = players.length > 1 ? [players.slice(0, half), players.slice(half)] : [players]
  const remove = p => {
    if (window.confirm(`Remove ${p.player_name} and their results?`)) {
      run(supabase.from('shuffle_players').delete().eq('id', p.id), [
        'trash',
        'Player removed',
        p.player_name
      ])
    }
  }
  return (
    <section className="dh-card min-w-0 overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-[17px] sm:px-6 sm:py-5">
        <h2 className={CARD_TITLE}>Player pool</h2>
        <span className="dh-pill">{present} present</span>
      </div>
      {!players.length && <p className="px-3.5 sm:px-6 pb-6 text-sm text-muted">No players yet.</p>}
      {players.length > 0 && (
        <div className="grid xl:grid-cols-2 xl:divide-x divide-rule">
          {columns.map((list, i) => (
            <table key={i} className="w-full self-start table-fixed">
              <colgroup>
                <col />
                <col className="w-[84px]" />
                <col className="w-[40px]" />
                <col className="w-[64px]" />
                {isAdmin && <col className="w-[52px]" />}
              </colgroup>
              <thead className={`bg-[#EFF4FA] ${i ? 'hidden xl:table-header-group' : ''}`}>
                <tr>
                  <th className={`${POOL_TH} pl-3 sm:pl-[22px]`}>Name</th>
                  <th className={POOL_TH}>Position</th>
                  <th className={`${POOL_TH} text-center`}>Tier</th>
                  <th className={`${POOL_TH} pr-3 text-center`}>Present</th>
                  {isAdmin && (
                    <th>
                      <span className="sr-only">Remove</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {list.map(p => (
                  <tr key={p.id} className="border-t border-rule">
                    <td className="py-1 pr-1.5 pl-3 sm:pl-[22px] text-sm leading-5 font-semibold [overflow-wrap:anywhere]">
                      {p.player_name}
                    </td>
                    <td className="py-1 px-[3px] text-[13px] leading-5 font-medium text-muted">
                      {p.position}
                    </td>
                    <td className="py-1 px-[3px] text-center">
                      <TierBadge tier={p.skill_tier} />
                    </td>
                    <td className="py-1 pl-[3px] pr-3">
                      {isAdmin ? (
                        <button
                          type="button"
                          role="switch"
                          aria-checked={p.checked_in}
                          aria-label={`${p.player_name} is present`}
                          onClick={() =>
                            run(
                              supabase
                                .from('shuffle_players')
                                .update({ checked_in: !p.checked_in })
                                .eq('id', p.id)
                            )
                          }
                          className="flex items-center justify-center w-full min-h-[44px]"
                        >
                          <span
                            className={`flex shrink-0 w-[42px] h-6 rounded-full p-[3px] transition-colors ${p.checked_in ? 'bg-royal' : 'bg-slate-400'}`}
                          >
                            <span
                              className={`w-[18px] h-[18px] rounded-full bg-white transition-transform ${p.checked_in ? 'translate-x-[18px]' : ''}`}
                            />
                          </span>
                        </button>
                      ) : (
                        <span
                          className={`flex items-center justify-center min-h-[44px] text-[13px] font-semibold ${p.checked_in ? 'text-[#087248]' : 'text-muted'}`}
                        >
                          {p.checked_in ? 'Yes' : 'No'}
                        </span>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="pr-2">
                        <button
                          type="button"
                          onClick={() => remove(p)}
                          aria-label={`Remove ${p.player_name}`}
                          className="dh-icon-btn"
                        >
                          <Trash2 size={17} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </div>
      )}
    </section>
  )
}

export function DrawSettings({ size, setSize, mode, setMode, present, generate }) {
  const onCourt = Math.floor(present / (size * 2)) * size * 2
  return (
    <section className="dh-card px-4 py-[18px] sm:p-[25px] flex flex-col justify-between gap-[18px] sm:gap-6 lg:min-h-[666px]">
      <h2 className={`${CARD_TITLE} flex items-center justify-between`}>
        Draw settings <SlidersHorizontal size={22} className="text-royal" />
      </h2>
      <div>
        <span className="dh-label">Format</span>
        <Segmented full label="Format" options={SIZES} value={size} onChange={setSize} />
      </div>
      <fieldset className="space-y-2 sm:space-y-[11px]">
        <legend className="dh-label">Shuffle mode</legend>
        {MODES.map(m => (
          <label
            key={m.value}
            className={`flex items-center gap-2.5 sm:gap-3 min-h-[70px] sm:min-h-[76px] rounded-[10px] border p-3 sm:p-[15px] cursor-pointer ${
              mode === m.value
                ? 'border-royal ring-1 ring-inset ring-royal bg-haze'
                : 'border-line hover:border-royal'
            }`}
          >
            <input
              type="radio"
              name="mode"
              checked={mode === m.value}
              onChange={() => setMode(m.value)}
              className="w-[18px] h-[18px] shrink-0 accent-royal"
            />
            <span>
              <span className="block text-[15px] leading-[21px] font-semibold">{m.label}</span>
              <span className="block mt-[3px] text-[13px] leading-[18px] text-muted">{m.help}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div>
        <p className="flex justify-between gap-3 mb-3 sm:mb-[15px] text-sm leading-[22px] font-medium text-muted">
          <span>{onCourt ? 'This draw' : 'Players needed'}</span>
          <span>
            <b className="text-[15px] text-ink">{onCourt || size * 2}</b> on court
            {onCourt > 0 && present > onCourt && `, ${present - onCourt} sitting out`}
          </span>
        </p>
        <button
          type="button"
          onClick={generate}
          className="dh-btn-primary w-full min-h-[51px] sm:min-h-[55px] !rounded-[10px] !text-base !font-bold"
        >
          <Shuffle size={21} /> Generate Teams
        </button>
      </div>
    </section>
  )
}

export function Teams({ draw, updateDraw, players, generate, run, isAdmin, onLeaderboard }) {
  const [swapping, setSwapping] = useState(null)

  // The draw stores ids only, so names and tiers always come from the live list.
  const byId = new Map(players.map(p => [p.id, p]))
  const resolve = ids => ids.map(id => byId.get(id)).filter(Boolean)
  const teams = draw.teams.map(resolve)
  const sitOut = resolve(draw.sitOut)
  const locked = new Set(draw.locked)

  const toggleLock = id =>
    updateDraw(d => ({
      ...d,
      locked: d.locked.includes(id) ? d.locked.filter(x => x !== id) : [...d.locked, id]
    }))
  const swap = id => {
    if (!swapping) return setSwapping(id)
    if (swapping !== id) {
      const trade = list => list.map(x => (x === swapping ? id : x === id ? swapping : x))
      updateDraw(d => ({ ...d, teams: d.teams.map(trade), sitOut: trade(d.sitOut) }))
    }
    setSwapping(null)
  }
  const newDraw = () => {
    setSwapping(null)
    generate()
  }

  const row = (p, onTeam) => (
    <li
      key={p.id}
      className={`flex items-center gap-[7px] sm:gap-[9px] border-t border-rule pl-4 pr-1.5 sm:pl-[22px] sm:pr-2.5 min-h-[55px] sm:min-h-[62px] py-1 ${swapping === p.id ? 'bg-yellow-50' : ''}`}
    >
      <span className="flex-1 min-w-0 truncate text-[15px] leading-[22px] sm:text-base sm:leading-6 font-semibold">
        {p.player_name}
      </span>
      <span className="rounded-md border border-line bg-paper px-2 sm:px-2.5 py-[5px] text-[13px] leading-[18px] font-medium text-muted">
        {p.position}
      </span>
      <TierBadge large tier={p.skill_tier} />
      {isAdmin && (
        <span className="flex shrink-0">
          <button
            type="button"
            onClick={() => swap(p.id)}
            disabled={locked.has(p.id)}
            aria-pressed={swapping === p.id}
            aria-label={`Swap ${p.player_name}`}
            title="Swap"
            className={`dh-icon-btn !w-9 ${swapping === p.id ? '!text-royal' : ''}`}
          >
            <ArrowLeftRight size={17} />
          </button>
          {onTeam && (
            <button
              type="button"
              onClick={() => toggleLock(p.id)}
              aria-pressed={locked.has(p.id)}
              aria-label={`Lock ${p.player_name} to this team`}
              title={locked.has(p.id) ? 'Unlock' : 'Lock to this team'}
              className={`dh-icon-btn !w-9 ${locked.has(p.id) ? '!text-royal bg-mist' : ''}`}
            >
              {locked.has(p.id) ? <Lock size={17} /> : <LockOpen size={17} />}
            </button>
          )}
        </span>
      )}
    </li>
  )

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-[13px] sm:gap-4 mb-4 sm:mb-6">
        <div>
          <h2 className="dh-h2">Lineup</h2>
          <p className="mt-[5px] text-sm leading-[22px] font-medium text-muted" aria-live="polite">
            {swapping ? (
              <b className="text-royal">
                Now choose who to swap with, or press the same player to cancel.
              </b>
            ) : (
              <>
                <b className="font-semibold text-royal">
                  {draw.size}v{draw.size}
                </b>{' '}
                · {MODES.find(m => m.value === draw.mode).label}
              </>
            )}
          </p>
        </div>
        <div className="flex w-full sm:w-auto gap-2.5 sm:gap-3">
          {isAdmin && (
            <button
              type="button"
              onClick={newDraw}
              className="dh-btn-outline px-3.5 text-sm sm:px-[19px] sm:text-[15px] whitespace-nowrap"
            >
              <Shuffle size={18} /> New draw
            </button>
          )}
          <button
            type="button"
            onClick={onLeaderboard}
            className="dh-btn-primary flex-1 sm:flex-none px-3.5 text-sm sm:px-[19px] sm:text-[15px] whitespace-nowrap"
          >
            <Trophy size={19} /> View leaderboard
          </button>
        </div>
      </div>

      <div className="grid xl:grid-cols-3 gap-[15px] sm:gap-[22px] items-start">
        <div className="min-w-0 xl:col-span-2 space-y-[15px] sm:space-y-8">
          {Array.from({ length: teams.length / 2 }, (_, game) => {
            const pair = [game * 2, game * 2 + 1]
            return (
              <section key={game} className="space-y-4">
                <div className="grid md:grid-cols-2 gap-[15px] sm:gap-[22px] items-start">
                  {pair.map(i => (
                    <div key={i} className="dh-card min-w-0 overflow-hidden">
                      <h3
                        className={`flex items-center gap-2.5 sm:gap-3 px-4 py-3.5 sm:px-[22px] sm:py-[19px] ${i % 2 ? 'bg-gold' : 'bg-royal text-white'}`}
                      >
                        <Shirt size={23} />{' '}
                        <span className="dh-heading flex-1 text-xl leading-7 sm:text-[23px] sm:leading-8">
                          {teamName(i)}
                        </span>
                        <span
                          className="text-xs font-semibold"
                          title="A = 3, B = 2, C = 1, none = 2"
                        >
                          Skill {teamSkill(teams[i])}
                        </span>
                      </h3>
                      <ul>{teams[i].map(p => row(p, true))}</ul>
                    </div>
                  ))}
                </div>
                {isAdmin && (
                  <GameScore
                    key={draw.id}
                    names={pair.map(teamName)}
                    recorded={draw.recorded.includes(game)}
                    onSave={async ([a, b]) => {
                      const ok = await run(
                        supabase.rpc('record_shuffle_game', {
                          p_team_a: draw.teams[pair[0]],
                          p_team_b: draw.teams[pair[1]],
                          p_score_a: a,
                          p_score_b: b
                        }),
                        [
                          'trophy',
                          a === b ? 'Game recorded' : `${teamName(pair[a > b ? 0 : 1])} wins`,
                          `${Math.max(a, b)}–${Math.min(a, b)}`
                        ]
                      )
                      if (ok)
                        updateDraw(d =>
                          d.id === draw.id ? { ...d, recorded: [...d.recorded, game] } : d
                        )
                    }}
                  />
                )}
              </section>
            )
          })}
        </div>
        <section className="dh-card min-w-0 overflow-hidden">
          <h3 className="flex items-center gap-2.5 sm:gap-3 px-4 py-3.5 sm:px-[22px] sm:py-[19px] bg-[#E8EEF6]">
            <Clock size={23} />{' '}
            <span className="dh-heading flex-1 text-xl leading-7 sm:text-[23px] sm:leading-8">
              Sit-out / bye queue
            </span>
            <span className="grid place-items-center min-w-[33px] h-[29px] rounded-[7px] bg-white text-sm font-bold text-navy">
              {sitOut.length}
            </span>
          </h3>
          <ul>{sitOut.map(p => row(p, false))}</ul>
          <p className="border-t border-rule px-4 py-3.5 sm:px-[22px] sm:py-5 text-sm leading-[21px] text-muted">
            {sitOut.length
              ? 'These players sit out the current round and go first in the next draw.'
              : 'Everyone is playing this round.'}
          </p>
        </section>
      </div>
    </>
  )
}

function GameScore({ names, recorded, onSave }) {
  const [scores, setScores] = useState(['', ''])
  const [saving, setSaving] = useState(false)
  if (recorded)
    return (
      <p className="dh-card px-4 sm:px-[22px] py-4 text-sm font-semibold text-[#087248]">
        Result saved to the leaderboard.
      </p>
    )

  const submit = async e => {
    e.preventDefault()
    setSaving(true)
    await onSave(scores.map(Number))
    setSaving(false)
  }
  return (
    <form
      onSubmit={submit}
      className="dh-card flex flex-wrap items-end gap-3 sm:gap-4 px-4 sm:px-[22px] py-4"
    >
      {names.map((name, i) => (
        <label key={name} className="block flex-1 sm:flex-none sm:w-36">
          <span className="dh-label">{name} score</span>
          <input
            type="number"
            min="0"
            max="99"
            required
            className="dh-input"
            value={scores[i]}
            onChange={e => setScores(s => s.map((x, j) => (j === i ? e.target.value : x)))}
          />
        </label>
      ))}
      <button type="submit" disabled={saving} className="dh-btn-soft w-full sm:w-auto">
        <Trophy size={19} /> Save result
      </button>
    </form>
  )
}

const pointDiff = p => p.points_for - p.points_against

const STATS = [
  { key: 'played', label: 'Played', short: 'P', value: p => p.games_played },
  { key: 'wins', label: 'Wins', short: 'W', value: p => p.wins },
  { key: 'for', label: 'Points For', short: 'PF', value: p => p.points_for },
  { key: 'against', label: 'Points Against', short: 'PA', value: p => p.points_against },
  { key: 'diff', label: 'Point Differential', short: '±', value: pointDiff }
]
const MEDALS = ['bg-gold', 'bg-[#DCE5F0]', 'bg-[#F4D4B3]']
const STAT_CELL =
  'px-0 md:px-3 text-center text-[13px] leading-[19px] md:text-[15px] md:leading-[22px]'

export function Leaderboard({ players, run, isAdmin, loading }) {
  const [sort, setSort] = useState('wins')
  const { value } = STATS.find(s => s.key === sort)
  const byRank = [...players].sort(
    (a, b) => b.wins - a.wins || b.points_for - a.points_for || pointDiff(b) - pointDiff(a)
  )
  const rankOf = new Map(byRank.map((p, i) => [p.id, i]))
  const rows = [...byRank].sort((a, b) => value(b) - value(a))
  const rounds = Math.max(0, ...players.map(p => p.games_played))
  const reset = () => {
    if (window.confirm('Clear the wins and points of every player in this game?')) {
      run(
        supabase
          .from('shuffle_players')
          .update({ games_played: 0, wins: 0, points_for: 0, points_against: 0 })
          .in(
            'id',
            players.map(p => p.id)
          ),
        ['undo', 'Leaderboard reset']
      )
    }
  }

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-[5px] mb-4 sm:mb-[19px]">
        <h2 className="dh-h2 flex items-center justify-between gap-[13px] w-full sm:w-auto">
          Individual leaderboard <StatusBadge status="LIVE" />
        </h2>
        <div className="flex items-center justify-between gap-4 w-full sm:w-auto text-[13px] sm:text-sm font-medium text-muted">
          {rounds} {rounds === 1 ? 'round' : 'rounds'} completed
          {isAdmin && (
            <button type="button" onClick={reset} className="dh-btn-outline dh-btn-sm">
              <RotateCcw size={17} /> Reset
            </button>
          )}
        </div>
      </div>
      {loading ? (
        <SkeletonRows count={6} />
      ) : !players.length ? (
        <EmptyState>Players appear here once they are in the game.</EmptyState>
      ) : (
        <>
          <div className="dh-card overflow-hidden md:overflow-x-auto">
            <table className="w-full table-fixed md:table-auto tabular-nums">
              <thead className="bg-[#EAF0F8]">
                <tr className="text-xs md:text-[13px] font-semibold text-muted">
                  <th className="w-[38px] md:w-[92px] pl-1 md:pl-3 font-semibold">
                    <span className="md:hidden">#</span>
                    <span className="hidden md:inline">Rank</span>
                  </th>
                  <th className="px-1 md:px-3 text-left font-semibold">Player</th>
                  <th className="hidden md:table-cell px-3 text-left font-semibold">Position</th>
                  {STATS.map(({ key, label, short }) => (
                    <th
                      key={key}
                      aria-sort={sort === key ? 'descending' : undefined}
                      className={`${key === 'played' ? 'w-[30px]' : 'w-[41px]'} md:w-auto px-0 font-semibold`}
                    >
                      <button
                        type="button"
                        onClick={() => setSort(key)}
                        aria-label={`Sort by ${label}`}
                        className={`inline-flex items-center justify-center gap-0.5 md:gap-1 w-full min-h-[44px] whitespace-nowrap hover:text-royal ${sort === key ? 'text-royal' : 'text-navy'}`}
                      >
                        <span className="md:hidden">{short}</span>
                        <span className="hidden md:inline">{label}</span>
                        {sort === key && (
                          <ArrowDown className="w-3 h-3 md:w-[15px] md:h-[15px] shrink-0" />
                        )}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows
                  .map(p => [p, rankOf.get(p.id)])
                  .map(([p, i]) => (
                    <tr
                      key={p.id}
                      className={`h-[59px] md:h-[49px] border-t border-[#E5EBF3] ${i === 0 ? 'bg-[#FFFCED]' : ''}`}
                    >
                      <td className="pl-1 md:pl-3 text-center">
                        <span
                          className={`inline-grid place-items-center w-[25px] h-[25px] md:w-[29px] md:h-[27px] rounded-[7px] text-xs md:text-sm ${
                            MEDALS[i] ? `${MEDALS[i]} font-bold` : 'font-semibold text-muted'
                          }`}
                        >
                          {i + 1}
                        </span>
                      </td>
                      <td className="px-1 md:px-3 py-1.5">
                        <span
                          className={`block truncate md:max-w-[200px] lg:max-w-[320px] text-[13px] leading-[19px] md:text-[15px] md:leading-[22px] ${i === 0 ? 'font-bold' : 'font-semibold'}`}
                        >
                          {p.player_name}
                        </span>
                        <span className="md:hidden block mt-0.5 text-xs leading-[17px] font-medium text-muted">
                          {p.position}
                        </span>
                      </td>
                      <td className="hidden md:table-cell px-3 text-sm font-medium text-muted">
                        {p.position}
                      </td>
                      {STATS.map(({ key, value }) => {
                        const n = value(p)
                        const tone =
                          key === 'wins'
                            ? 'font-bold text-royal'
                            : key !== 'diff'
                              ? 'font-medium'
                              : `font-bold ${n > 0 ? 'text-[#087248]' : n < 0 ? 'text-[#B52D2A]' : 'text-muted'}`
                        return (
                          <td key={key} className={`${STAT_CELL} ${tone}`}>
                            {key !== 'diff' ? n : n > 0 ? `+${n}` : n < 0 ? `−${-n}` : 0}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <p
            aria-hidden="true"
            className="md:hidden mt-3 px-1 flex flex-wrap gap-x-4 text-xs leading-[21px] text-muted"
          >
            {STATS.map(s => (
              <span key={s.key}>
                <b className="font-semibold">{s.short}</b> {s.label}
              </span>
            ))}
          </p>
        </>
      )}
    </section>
  )
}
