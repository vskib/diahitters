import { useState } from 'react'
import { ChevronDown, Columns3, Trophy } from './icons.js'
import { formatTime } from '../utils/format.js'
import { mainScore, resultText } from '../utils/scoring.js'
import { matchCode, poolStandings, seedMap, tieNotes, waitingFor } from '../utils/bracket.js'
import { matchCard } from '../utils/resultCard.js'
import ResultCardButton from './ResultCardButton.jsx'
import { StatusBadge } from './ui.jsx'

export default function BracketView({ matches, tournament }) {
  const pools = matches.filter(m => m.round_name.startsWith('Pool '))
  const knockout = matches.filter(m => !m.round_name.startsWith('Pool '))
  const lower = knockout.filter(m => m.round_name.startsWith('Lower '))
  const main = knockout.filter(m => !m.round_name.startsWith('Lower '))

  return (
    <div className="space-y-10">
      {main.length > 0 && <Rounds matches={main} all={knockout} tournament={tournament} />}
      {lower.length > 0 && (
        <section>
          <h2 className="dh-heading text-[32px] mb-4">Lower bracket</h2>
          <Rounds matches={lower} all={knockout} tournament={tournament} />
        </section>
      )}
      {pools.length > 0 && <Pools matches={pools} knockout={knockout} tournament={tournament} />}
    </div>
  )
}

const countLabel = n => `${n} ${n === 1 ? 'match' : 'matches'}`
const PLURAL = { Quarterfinal: 'Quarterfinals', Semifinal: 'Semifinals' }

function roundPlaces(name, roundsAfter) {
  if (name.startsWith('Lower ')) return 2 ** Math.floor(roundsAfter / 2)
  if (name.startsWith('Round of ')) return Number(name.slice(9)) / 2
  return { Quarterfinal: 4, Semifinal: 2 }[name] || 1
}

function Rounds({ matches, all, tournament }) {
  const [picked, setPicked] = useState(0)
  const seeds = seedMap(all)
  const orders = [...new Set(matches.map(m => m.round_order))].sort((a, b) => a - b)
  const rounds = orders.map((order, i) => {
    const round = matches.filter(m => m.round_order === order)
    const name = round[0].round_name
    const places = roundPlaces(name, orders.length - 1 - i)
    return {
      name,
      count: round.length,
      places: Array.from({ length: places }, (_, p) => round.find(m => m.slot_index === p))
    }
  })
  const current = Math.min(picked, rounds.length - 1)

  return (
    <>
      <div className="md:hidden flex rounded-[11px] overflow-x-auto bg-navy mb-3.5">
        {rounds.map((r, i) => (
          <button
            key={r.name}
            type="button"
            aria-pressed={i === current}
            onClick={() => setPicked(i)}
            className={`flex-1 flex flex-col items-center gap-px px-1.5 pt-2 pb-[5px] text-white whitespace-nowrap border-b-[3px] ${
              i === current ? 'bg-royal border-gold' : 'border-transparent'
            }`}
          >
            <span className="dh-heading !font-bold flex items-center gap-1 text-[15px] leading-[22px]">
              {r.name === 'Final' && <Trophy size={16} className="text-gold" />}
              {PLURAL[r.name] || r.name}
            </span>
            <span className="text-[11px] leading-4 font-medium text-[#E0ECFF]">
              {countLabel(r.count)}
            </span>
          </button>
        ))}
      </div>

      <div className="md:overflow-x-auto pb-4">
        <div className="md:flex md:min-w-max">
          {rounds.map((r, i) => (
            <div
              key={r.name}
              className={`${i === current ? 'flex' : 'hidden'} md:flex flex-col md:w-[380px] ${
                i < rounds.length - 1 ? 'md:mr-[62px]' : ''
              }`}
            >
              <h3
                className={`hidden md:flex items-center justify-between rounded-[9px] px-[18px] py-[11px] text-white ${
                  r.name === 'Final' ? 'bg-navy' : 'bg-royal'
                }`}
              >
                <span className="dh-heading !font-bold flex items-center gap-2 text-[22px] leading-7">
                  {r.name === 'Final' && <Trophy size={21} className="text-gold" />}
                  {PLURAL[r.name] || r.name}
                </span>
                <span className="text-[13px] leading-5 font-medium">{countLabel(r.count)}</span>
              </h3>
              <div className="flex-1 flex flex-col gap-3 md:gap-0 md:pt-2.5">
                {r.places.map((m, p) => (
                  <div
                    key={p}
                    className={`relative flex-1 md:flex items-center md:py-2 ${m ? 'flex' : 'hidden'}`}
                  >
                    {m && (
                      <>
                        <Connectors
                          match={m}
                          matches={matches}
                          narrowsIn={i > 0 && rounds[i - 1].places.length > r.places.length}
                          narrowsOut={
                            i < rounds.length - 1 && rounds[i + 1].places.length < r.places.length
                          }
                        />
                        <MatchCard match={m} all={all} seeds={seeds} tournament={tournament} />
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

function Connectors({ match: m, matches, narrowsIn, narrowsOut }) {
  const line = 'hidden md:block absolute border-[#9DB9DD]'
  const leadsOn = matches.some(x => x.id === m.next_match_id)
  const isFed = matches.some(x => x.next_match_id === m.id)
  return (
    <span aria-hidden="true">
      {isFed && narrowsIn && (
        <span className={`${line} right-full top-1/2 w-[31px] border-t-[1.5px]`} />
      )}
      {leadsOn && !narrowsOut && (
        <span className={`${line} left-full top-1/2 w-[62px] border-t-[1.5px]`} />
      )}
      {leadsOn && narrowsOut && (
        <span
          className={`${line} left-full w-[31px] h-1/2 border-r-[1.5px] ${
            m.slot_index % 2
              ? 'top-0 border-b-[1.5px] rounded-br-md'
              : 'top-1/2 border-t-[1.5px] rounded-tr-md'
          }`}
        />
      )}
    </span>
  )
}

const signed = n => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')

function Pools({ matches, knockout, tournament }) {
  const bySets = matches.some(m => m.set_scores?.length)
  const seeds = seedMap(matches)
  const pools = poolStandings(matches)
  // Once the knockout is drawn it says who moved on; until then the top two are only in front.
  const drawn = new Set(knockout.flatMap(m => [m.team_a_id, m.team_b_id]).filter(Boolean))
  const next =
    { 1: 'final', 2: 'semifinals', 4: 'quarterfinals' }[pools.length] || 'knockout rounds'
  return (
    <section>
      <h2 className="dh-heading text-[32px]">Pool play</h2>
      <p className="mt-1 mb-4 text-[15px] leading-6 text-muted">
        The first round. Every team plays each of the others in its pool once, and the{' '}
        <b className="font-semibold text-ink">top two of each pool go to the {next}</b>.
      </p>
      <div className="grid lg:grid-cols-2 gap-6">
        {pools.map(pool => {
          const games = matches
            .filter(m => m.round_name === pool.name)
            .sort((a, b) => a.slot_index - b.slot_index)
          const notes = tieNotes(pool, matches)
          return (
            <div key={pool.name} className="min-w-0 space-y-3">
              <div className="dh-card overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-thead">
                    <tr>
                      <th className="dh-th">{pool.name}</th>
                      <th className={NUMBER_HEAD}>Won</th>
                      <th className={NUMBER_HEAD}>Lost</th>
                      {bySets && <th className={NUMBER_HEAD}>Sets +/−</th>}
                      <th className={NUMBER_HEAD}>Points +/−</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pool.rows.map((r, i) => {
                      const through = drawn.has(r.id)
                      const ahead = through || (!drawn.size && i < 2 && r.played > 0)
                      return (
                        <tr
                          key={r.id}
                          className={`border-t border-rule ${ahead ? 'bg-[#EAF7F0]' : ''}`}
                        >
                          <td className="dh-td font-semibold">
                            <span className="flex items-center gap-2.5">
                              <span
                                className={`grid place-items-center shrink-0 w-6 h-6 rounded-full text-[13px] font-bold ${ahead ? 'bg-[#006444] text-white' : 'bg-[#EEF2F7] text-muted'}`}
                              >
                                {i + 1}
                              </span>
                              <span className="min-w-0">
                                {r.name}
                                {through && (
                                  <span className="block text-xs leading-4 font-semibold text-[#006444]">
                                    Moved on
                                  </span>
                                )}
                              </span>
                            </span>
                          </td>
                          <td className={`${NUMBER} font-bold`}>{r.wins}</td>
                          <td className={NUMBER}>{r.played - r.wins}</td>
                          {bySets && <td className={NUMBER}>{signed(r.setDiff)}</td>}
                          <td className={NUMBER}>{signed(r.pf - r.pa)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              {notes.map(note => (
                <p key={note} className="px-1 text-[13px] leading-5 text-muted">
                  {note}
                </p>
              ))}
              <PoolMatches name={pool.name} matches={games}>
                {games.map(m => (
                  <MatchCard
                    key={m.id}
                    match={m}
                    all={matches}
                    seeds={seeds}
                    tournament={tournament}
                  />
                ))}
              </PoolMatches>
            </div>
          )
        })}
      </div>
      <p className="mt-4 text-[13px] leading-5 text-muted">
        Points +/− is points scored minus points given up.
      </p>
    </section>
  )
}

const NUMBER_HEAD = 'dh-th !px-2 sm:!px-4 !text-center whitespace-nowrap'
const NUMBER = 'dh-td !px-2 sm:!px-4 text-center tabular-nums'

function PoolMatches({ name, matches, children }) {
  const [open, setOpen] = useState(() => matches.some(m => m.status !== 'FINISHED'))
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="dh-link gap-1.5 min-h-[44px] px-1 text-sm"
      >
        {open ? 'Hide' : 'Show'} the {countLabel(matches.length)} of {name}
        <ChevronDown size={17} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <div className="t-fold" data-open={open ? '' : undefined}>
        <div>
          <div className="grid sm:grid-cols-2 gap-3 pt-1">{children}</div>
        </div>
      </div>
    </div>
  )
}

function MatchCard({ match: m, all, seeds, tournament }) {
  const [scoreA, scoreB] = mainScore(m)
  return (
    <div className="w-full bg-white border border-[#D5DFED] rounded-xl px-3.5 py-3 md:px-[17px] md:py-[13px] shadow-[0_2px_3px_rgba(16,47,89,.05)]">
      <div className="flex items-center gap-[7px] pb-[7px] mb-2 md:pb-2 border-b border-[#E6EBF3] text-xs md:text-[13px] leading-[18px] text-muted">
        <span className="md:hidden pr-[7px] border-r border-field leading-[13px] font-bold text-royal whitespace-nowrap">
          {matchCode(m)}
        </span>
        <Columns3 size={17} aria-hidden="true" className="shrink-0 text-royal" />
        <span className="flex-1 min-w-0 truncate font-medium">
          <span className="font-semibold">
            {m.court_number ? `Court ${m.court_number}` : 'Court TBA'}
          </span>{' '}
          · {formatTime(m.scheduled_at)}
        </span>
        <StatusBadge status={m.status}>{m.status === 'FINISHED' ? 'Final' : m.status}</StatusBadge>
        {m.status === 'FINISHED' && m.winner_id && (
          <ResultCardButton
            card={matchCard(m, tournament)}
            label="Share result"
            className="grid place-items-center w-11 h-11 -my-3 -mr-3 shrink-0 text-royal hover:text-navy"
          >
            {null}
          </ResultCardButton>
        )}
      </div>
      <div className="space-y-[5px]">
        {[
          ['A', m.team_a, m.team_a_id, scoreA],
          ['B', m.team_b, m.team_b_id, scoreB]
        ].map(([slot, team, id, score]) => {
          const won = Boolean(id) && m.winner_id === id
          const waiting = m.status === 'SCHEDULED'
          return (
            <div key={slot} className="flex items-center gap-2">
              <span className="w-5 shrink-0 text-center text-[13px] font-medium text-[#56657A]">
                {seeds[id] || '–'}
              </span>
              <span
                className={`flex-1 min-w-0 truncate text-base leading-[22px] ${team ? 'font-semibold' : 'font-medium text-muted'}`}
              >
                {team?.team_name || waitingFor(m, slot, all)}
                {won && <span className="sr-only"> (winner)</span>}
              </span>
              <span
                className={`grid place-items-center shrink-0 min-w-[37px] h-[29px] px-1 rounded-[7px] text-[15px] font-bold tabular-nums ${
                  won
                    ? 'bg-royal text-white'
                    : waiting
                      ? 'bg-[#F2F5F9] text-slate-500'
                      : 'bg-[#EAF0F8] text-navy'
                }`}
              >
                {waiting ? '–' : score}
              </span>
            </div>
          )
        })}
      </div>
      {resultText(m) && (
        <p className="mt-2 pt-2 border-t border-[#E6EBF3] text-[13px] leading-[18px] font-medium text-muted tabular-nums">
          {resultText(m)}
        </p>
      )}
    </div>
  )
}
