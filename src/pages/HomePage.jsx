import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { publicClient, supabase } from '../lib/supabaseClient.js'
import { useTournaments } from '../lib/useTournaments.js'
import { divisionLabel, formatDate, formatWhen, isAcceptingTeams, openShuffle } from '../utils/format.js'
import { homeState } from '../utils/home.js'
import DivisionPhoto from '../components/DivisionPhoto.jsx'
import Hero from '../components/Hero.jsx'
import { LastTournament, LiveResults } from '../components/HomeResults.jsx'
import HowToJoin from '../components/HowToJoin.jsx'
import TournamentCard from '../components/TournamentCard.jsx'
import { Loading, Skeleton, SkeletonCards } from '../components/Skeleton.jsx'
import { ErrorNote } from '../components/ui.jsx'

export default function HomePage () {
  const { tournaments, loading, error } = useTournaments()
  const [counts, setCounts] = useState({})
  const [spots, setSpots] = useState({}) // empty until 15_waitlist.sql has been run

  // Every open tournament gets the same division cards; with none open, the one being played or coming up does.
  const { state, shown, featured, live, last } = homeState(tournaments)
  const others = tournaments.filter(t => !shown.includes(t) && t !== last)
  const several = shown.length > 1
  const shownIds = shown.map(t => t.id).join()

  useEffect(() => {
    if (!shownIds) return
    Promise.all(shownIds.split(',').map(id => supabase.rpc('division_spots', { p_tournament: id })
      .then(({ data }) => (data || []).map(s => [id + s.division, s])))).then(lists => setSpots(Object.fromEntries(lists.flat())))
    publicClient.from('teams').select('tournament_id, division')
      .in('tournament_id', shownIds.split(',')).eq('payment_status', 'APPROVED')
      .then(({ data }) => {
        const next = {}
        for (const { tournament_id: id, division } of data || []) {
          next[id + division] = (next[id + division] || 0) + 1
        }
        setCounts(next)
      })
  }, [shownIds])

  return (
    <>
      {loading ? <HeroSkeleton /> : <Hero {...{ tournament: featured, state, last }} shuffleOpen={Boolean(openShuffle(tournaments))} failed={Boolean(error)} />}
      <div className="pb-10 sm:pb-16">
        {(loading || error) && (
          <div className="dh-page pt-9 sm:pt-12"><ErrorNote>{error}</ErrorNote>{loading && <SkeletonCards className={GRID} />}</div>
        )}
        {featured && (
          <section className="dh-page pt-9 sm:pt-12">
            <h2 className={`${HEADING} mb-[19px] sm:mb-[22px]`}>{state === 'open' ? 'Open divisions' : 'Divisions'}</h2>
            <div className={GRID}>
              {shown.flatMap(t => t.divisions.map(d => (
                <DivisionCard key={t.id + d} division={d} tournament={t} count={counts[t.id + d] || 0} spots={spots[t.id + d]} showEvent={several} />
              )))}
            </div>
          </section>
        )}

        {live && <LiveResults key={live.id} tournament={live} />}
        {last && <div className={featured ? 'mt-10 sm:mt-14' : ''}><LastTournament key={last.id} tournament={last} showResults={!live} /></div>}
        {!loading && state !== 'open' && <HowToJoin />}

        {others.length > 0 && (
          <section className="dh-page pt-9 sm:pt-12">
            <h2 className={`${HEADING} mb-[19px] sm:mb-[22px]`}>More tournaments</h2>
            <div className={GRID}>
              {others.map(t => <TournamentCard key={t.id} tournament={t} />)}
            </div>
          </section>
        )}
      </div>
    </>
  )
}

function HeroSkeleton () {
  return (
    <Loading className="bg-arena">
      <div className="dh-page pt-[164px] md:pt-[60px] pb-[26px] md:pb-[70px] space-y-5 [&_span]:!bg-white/15">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-12 md:h-[72px] w-4/5 md:w-[520px]" />
        <Skeleton className="h-12 md:h-[72px] w-3/5 md:w-[400px]" />
        <Skeleton className="h-[52px] w-full md:w-[460px]" />
      </div>
    </Loading>
  )
}

const HEADING = 'dh-heading text-[30px] leading-[36px] sm:text-[42px] sm:leading-[48px]'
const GRID = 'grid md:grid-cols-2 xl:grid-cols-3 gap-[14px] md:gap-[22px]'

function DivisionCard ({ division, tournament: t, count, spots, showEvent }) {
  const max = t.max_teams_per_division
  const full = spots ? !spots.can_register : count >= max
  const waitlist = Boolean(spots) && full && isAcceptingTeams(t)
  const accepting = isAcceptingTeams(t) && !full
  return (
    <article className="dh-card relative overflow-hidden flex items-center min-h-[150px] xl:min-h-[188px] py-3 pl-[18px] xl:pl-6">
      <div className="absolute inset-y-0 right-0 w-[155px] xl:w-[194px]"
        style={{ clipPath: 'polygon(22.7% 0, 100% 0, 100% 100%, 0 100%)' }}>
        <DivisionPhoto division={division} />
      </div>
      <div aria-hidden="true" className="absolute inset-y-0 right-[121px] xl:right-[152px] w-[41px] xl:w-[50px] bg-gold"
        style={{ clipPath: 'polygon(86% 0, 100% 0, 14% 100%, 0 100%)' }} />
      <div className="relative">
        <h3 className="dh-heading text-[27px] leading-[34px] xl:text-[32px] xl:leading-10">{divisionLabel(division)}</h3>
        {showEvent && (
          <div className="mt-1 w-[165px] xl:w-[185px] text-xs leading-[17px] text-muted">
            <p className="font-semibold text-ink">{formatWhen(t)}</p>
            <p className="break-words">{t.venue || 'Venue to be announced'}</p>
            {t.registration_closes && <p>Register by {formatDate(t.registration_closes)}</p>}
          </div>
        )}
        <p className="flex items-center gap-[5px] pt-[5px] xl:pt-[9px] text-[13px] leading-[22px] font-medium text-muted">
          <b className="text-[15px] text-ink">{count}/{max}</b> teams confirmed
        </p>
        <div className="mt-[7px] xl:mt-[9px] w-[170px] max-w-full h-[7px] rounded-[5px] bg-rule overflow-hidden">
          <div className="h-full rounded-[5px] bg-royal" style={{ width: `${Math.min(100, (count / max) * 100)}%` }} />
        </div>
        <Link
          to={accepting || waitlist ? `/register?tournament=${t.id}&division=${division}` : `/brackets?tournament=${t.id}`}
          className="dh-link gap-2 min-h-[44px] mt-0.5 -mb-3 xl:mt-2.5 text-sm xl:text-[15px] whitespace-nowrap"
        >
          {accepting ? 'Register' : waitlist ? 'Full, join the waitlist' : 'View bracket'}
        </Link>
      </div>
    </article>
  )
}
