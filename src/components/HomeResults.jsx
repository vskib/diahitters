import { Link } from 'react-router-dom'
import { useMatches } from '../lib/useMatches.js'
import { matchCode } from '../utils/bracket.js'
import { divisionLabel, formatDates } from '../utils/format.js'
import { latestResults } from '../utils/home.js'
import { podium } from '../utils/podium.js'
import { scoreText } from '../utils/scoring.js'
import { SkeletonRows } from './Skeleton.jsx'
import { ErrorNote } from './ui.jsx'

const HEADING = 'dh-heading text-[30px] leading-[36px] sm:text-[42px] sm:leading-[48px]'

/** The last finished tournament: its champions, and its other results unless a live tournament has newer ones. */
export function LastTournament ({ tournament: t, showResults }) {
  const { matches, loading, error } = useMatches(t.id)
  const champions = t.divisions.map(division => {
    const played = matches.filter(m => m.division === division)
    return { division, places: podium(played), final: played.find(m => m.round_name === 'Final') }
  }).filter(d => d.places?.[0]?.place === 1)

  if (loading) return <div className="dh-page py-10"><SkeletonRows count={3} /></div>
  return (
    <>
      {champions.length > 0 ? (
        <section className="bg-gold text-ink">
          <div className="dh-page py-9 sm:py-14">
            <h2 className="text-lg sm:text-xl font-bold break-words">{t.name} champions</h2>
            <p className="text-[15px] leading-6">{formatDates(t)}</p>
            <ul className={`mt-6 sm:mt-8 grid gap-x-10 gap-y-7 ${champions.length > 1 ? 'md:grid-cols-2' : ''} ${champions.length > 2 ? 'xl:grid-cols-3' : ''}`}>
              {champions.map(({ division, places, final }) => (
                <li key={division} className="min-w-0 border-t-4 border-ink pt-3">
                  <p className="font-semibold">{divisionLabel(division)}</p>
                  <p className={`dh-heading break-words mt-1 !leading-none ${champions.length > 1 ? 'text-[38px] xl:text-[46px]' : 'text-[42px] sm:text-[72px]'}`}>{places[0].teams[0].name}</p>
                  {places[1]?.place === 2 && <p className="mt-3 text-[15px] leading-6 break-words">{finalText(final, places[1].teams[0].name)}</p>}
                </li>
              ))}
            </ul>
            <Link to={`/awards?tournament=${t.id}`} className="inline-flex items-center min-h-[44px] mt-5 font-bold underline underline-offset-4 hover:no-underline">See all awards</Link>
          </div>
        </section>
      ) : (
        <section className="dh-page pt-9 sm:pt-12">
          <h2 className={`${HEADING} break-words`}>{t.name}</h2>
          <p className="mt-1 text-[15px] text-muted">{formatDates(t)}</p>
          <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>
          <Link to={`/brackets?tournament=${t.id}`} className="dh-link min-h-[44px]">View brackets</Link>
        </section>
      )}
      {showResults && <Results tournament={t} matches={latestResults(matches, { final: !champions.length })} title="Results" />}
    </>
  )
}

/** The newest scores of the tournament being played. Shows nothing until a match is finished. */
export function LiveResults ({ tournament }) {
  const { matches } = useMatches(tournament.id)
  return <Results tournament={tournament} matches={latestResults(matches)} title="Latest results" />
}

function Results ({ tournament: t, matches, title }) {
  if (!matches.length) return null
  return (
    <section className="dh-page pt-9 sm:pt-12">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6">
        <h2 className={HEADING}>{title}</h2>
        <Link to={`/brackets?tournament=${t.id}`} className="dh-link min-h-[44px]">Full bracket</Link>
      </div>
      <ul className="mt-3 border-b border-line">
        {matches.map(m => <Result key={m.id} match={m} />)}
      </ul>
    </section>
  )
}

function Result ({ match: m }) {
  const team = (id, name) => <span className={`min-w-0 break-words ${m.winner_id === id ? 'font-bold' : 'text-muted'}`}>{name || 'Another team'}</span>
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:grid-cols-[200px_minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-4 sm:gap-x-6 gap-y-0.5 py-3 border-t border-line text-[15px] sm:text-[17px] leading-6">
      <p className="col-span-3 md:col-span-1 text-[13px] sm:text-sm text-muted">{divisionLabel(m.division)} {matchCode(m)}</p>
      <p className="min-w-0 text-right">{team(m.team_a_id, m.team_a?.team_name)}</p>
      <p className="min-w-[68px] text-center font-bold tabular-nums whitespace-nowrap">{scoreText(m)}</p>
      <p className="min-w-0">{team(m.team_b_id, m.team_b?.team_name)}</p>
    </li>
  )
}

/** "Beat Spikers 25–21 in the final", with the champion's score first. */
function finalText (final, runnerUp) {
  const score = scoreText(final)
  if (score === 'Forfeit') return `Won the final by forfeit against ${runnerUp}`
  const ordered = final.winner_id === final.team_a_id ? score : score.split('–').reverse().join('–')
  return `Beat ${runnerUp} ${ordered} in the final${final.by_forfeit ? ', by forfeit' : ''}`
}
