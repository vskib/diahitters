import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock } from '../components/icons.js'
import { publicClient, supabase } from '../lib/supabaseClient.js'
import { useTournaments } from '../lib/useTournaments.js'
import {
  divisionLabel,
  formatDate,
  formatWhen,
  hasTeams,
  isAcceptingTeams,
  isAcceptingPlayers
} from '../utils/format.js'
import DivisionPhoto from '../components/DivisionPhoto.jsx'
import Hero from '../components/Hero.jsx'
import SampleLink from '../components/SampleLink.jsx'
import TournamentCard from '../components/TournamentCard.jsx'
import { Loading, Skeleton, SkeletonCards } from '../components/Skeleton.jsx'
import { EmptyState, ErrorNote } from '../components/ui.jsx'

export default function HomePage() {
  const { tournaments, loading, error } = useTournaments()
  const [counts, setCounts] = useState({})
  const [spots, setSpots] = useState({}) // empty until 15_waitlist.sql has been run

  const byDate = [...tournaments].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'))
  const featured =
    byDate.find(isAcceptingTeams) || byDate.find(t => hasTeams(t) && t.status === 'ONGOING')
  const open = byDate.filter(isAcceptingTeams)
  const shown = open.length ? open : featured ? [featured] : []
  const others = tournaments.filter(t => !shown.includes(t))
  const several = shown.length > 1
  const shownIds = shown.map(t => t.id).join()

  useEffect(() => {
    if (!shownIds) return
    Promise.all(
      shownIds
        .split(',')
        .map(id =>
          supabase
            .rpc('division_spots', { p_tournament: id })
            .then(({ data }) => (data || []).map(s => [id + s.division, s]))
        )
    ).then(lists => setSpots(Object.fromEntries(lists.flat())))
    publicClient
      .from('teams')
      .select('tournament_id, division')
      .in('tournament_id', shownIds.split(','))
      .eq('payment_status', 'APPROVED')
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
      {loading ? (
        <HeroSkeleton />
      ) : (
        <Hero tournament={featured} shuffle={tournaments.find(isAcceptingPlayers)} />
      )}
      <div className="dh-page !px-[18px] sm:!px-6 pt-[26px] pb-[30px] sm:pt-[38px] sm:pb-12 space-y-10 sm:space-y-12">
        <ErrorNote>{error}</ErrorNote>
        {loading && <SkeletonCards className={GRID} />}

        {featured && (
          <section>
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-x-3 gap-y-[5px] mb-[19px] sm:mb-[22px]">
              <h2 className={HEADING}>Open divisions</h2>
              {!several && featured.registration_closes && (
                <p className="flex items-center gap-[7px] sm:gap-2 text-[13px] leading-5 sm:text-sm sm:leading-[22px] font-medium text-muted">
                  <Clock className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-royal" /> Registration
                  closes {formatDate(featured.registration_closes)}
                </p>
              )}
            </div>
            <div className={GRID}>
              {shown.flatMap(t =>
                t.divisions.map(d => (
                  <DivisionCard
                    key={t.id + d}
                    division={d}
                    tournament={t}
                    count={counts[t.id + d] || 0}
                    spots={spots[t.id + d]}
                    showEvent={several}
                  />
                ))
              )}
            </div>
          </section>
        )}

        {others.length > 0 && (
          <section>
            <h2 className={`${HEADING} mb-[19px] sm:mb-[22px]`}>
              {featured ? 'More tournaments' : 'Tournaments'}
            </h2>
            <div className={GRID}>
              {others.map(t => (
                <TournamentCard key={t.id} tournament={t} />
              ))}
            </div>
          </section>
        )}

        {!loading && !error && !tournaments.length && (
          <EmptyState>
            No tournaments yet. New ones will appear here as soon as they're announced.{' '}
            <SampleLink />
          </EmptyState>
        )}
      </div>
    </>
  )
}

function HeroSkeleton() {
  return (
    <Loading className="bg-[#00265D]">
      <div className="dh-page !px-5 sm:!px-6 pt-[164px] md:pt-[60px] pb-[26px] md:pb-[70px] space-y-5 [&_span]:!bg-white/15 [--dh-sheen:rgba(255,255,255,.12)]">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-12 md:h-[72px] w-4/5 md:w-[520px]" />
        <Skeleton className="h-12 md:h-[72px] w-3/5 md:w-[400px]" />
        <Skeleton className="h-[52px] w-full md:w-[460px]" />
      </div>
    </Loading>
  )
}

const HEADING = 'dh-heading text-[28px] leading-[37px] sm:text-[38px] sm:leading-[50px]'
const GRID = 'grid md:grid-cols-2 xl:grid-cols-3 gap-[14px] md:gap-[22px]'

function DivisionCard({ division, tournament: t, count, spots, showEvent }) {
  const max = t.max_teams_per_division
  const full = spots ? !spots.can_register : count >= max
  const waitlist = Boolean(spots) && full && isAcceptingTeams(t)
  const accepting = isAcceptingTeams(t) && !full
  return (
    <article className="dh-card relative overflow-hidden flex items-center min-h-[150px] xl:min-h-[188px] py-3 pl-[18px] xl:pl-6">
      <div
        className="absolute inset-y-0 right-0 w-[155px] xl:w-[194px]"
        style={{ clipPath: 'polygon(22.7% 0, 100% 0, 100% 100%, 0 100%)' }}
      >
        <DivisionPhoto division={division} />
      </div>
      <div
        aria-hidden="true"
        className="absolute inset-y-0 right-[121px] xl:right-[152px] w-[41px] xl:w-[50px] bg-gold"
        style={{ clipPath: 'polygon(86% 0, 100% 0, 14% 100%, 0 100%)' }}
      />
      <div className="relative">
        <h3 className="dh-heading text-[27px] leading-[34px] xl:text-[32px] xl:leading-10">
          {divisionLabel(division)}
        </h3>
        {showEvent && (
          <div className="mt-1 w-[165px] xl:w-[185px] text-xs leading-[17px] text-muted">
            <p className="font-semibold text-ink">{formatWhen(t)}</p>
            <p className="break-words">{t.venue || 'Venue to be announced'}</p>
            {t.registration_closes && <p>Register by {formatDate(t.registration_closes)}</p>}
          </div>
        )}
        <p className="flex items-center gap-[5px] pt-[5px] xl:pt-[9px] text-[13px] leading-[22px] font-medium text-muted">
          <b className="text-[15px] text-ink">
            {count}/{max}
          </b>{' '}
          Teams Confirmed
        </p>
        <div
          role="meter"
          aria-label="Teams confirmed"
          aria-valuemin={0}
          aria-valuemax={max}
          aria-valuenow={Math.min(count, max)}
          aria-valuetext={`${count} of ${max} teams`}
          className="mt-[7px] xl:mt-[9px] w-[170px] max-w-full h-[7px] rounded-[5px] bg-rule overflow-hidden"
        >
          <div
            className="h-full rounded-[5px] bg-royal"
            style={{ width: `${Math.min(100, (count / max) * 100)}%` }}
          />
        </div>
        <Link
          to={
            accepting || waitlist
              ? `/register?tournament=${t.id}&division=${division}`
              : `/brackets?tournament=${t.id}`
          }
          className="dh-link gap-2 min-h-[44px] mt-0.5 -mb-3 xl:mt-2.5 text-sm xl:text-[15px] whitespace-nowrap"
        >
          {accepting
            ? 'Register'
            : waitlist
              ? 'Full · Join waitlist'
              : full
                ? 'Full · Brackets'
                : 'View brackets'}
        </Link>
      </div>
    </article>
  )
}
