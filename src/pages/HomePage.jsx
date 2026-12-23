import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Clock } from 'lucide-react'
import { supabase } from '../lib/supabaseClient.js'
import { useTournaments } from '../lib/useTournaments.js'
import { divisionLabel, formatDate, isAcceptingTeams } from '../utils/format.js'
import { photoUrl } from '../lib/site.js'
import Hero from '../components/Hero.jsx'
import TournamentCard from '../components/TournamentCard.jsx'
import { Loading, Skeleton, SkeletonCards } from '../components/Skeleton.jsx'
import { EmptyState, ErrorNote } from '../components/ui.jsx'

// How each photo is cropped inside its slanted frame.
const PHOTOS = {
  Mens: { file: 'mens', size: 'cover', position: '50% 12%' },
  Womens: { file: 'womens', size: 'cover', position: 'left' },
  // Two portraits side by side: the women's one, then the men's.
  Mixed: { pair: ['womens', 'mens'] }
}
const OTHER_PHOTO = { file: 'team', size: 'cover', position: '60% center' }

export default function HomePage () {
  const { tournaments, loading, error } = useTournaments()
  const [counts, setCounts] = useState({})

  const byDate = [...tournaments].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'))
  const featured = byDate.find(isAcceptingTeams) || byDate.find(t => t.status === 'ONGOING')
  const others = tournaments.filter(t => t.id !== featured?.id)
  const featuredId = featured?.id

  useEffect(() => {
    if (!featuredId) return
    supabase.from('teams').select('division')
      .eq('tournament_id', featuredId).eq('payment_status', 'APPROVED')
      .then(({ data }) => {
        const next = {}
        for (const { division } of data || []) next[division] = (next[division] || 0) + 1
        setCounts(next)
      })
  }, [featuredId])

  return (
    <>
      {loading ? <HeroSkeleton /> : <Hero tournament={featured} />}
      <div className="dh-page !px-[18px] sm:!px-6 pt-[26px] pb-[30px] sm:pt-[38px] sm:pb-12 space-y-10 sm:space-y-12">
        <ErrorNote>{error}</ErrorNote>
        {loading && <SkeletonCards className={GRID} />}

        {featured && (
          <section>
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-x-3 gap-y-[5px] mb-[19px] sm:mb-[22px]">
              <h2 className={HEADING}>Open divisions</h2>
              {featured.registration_closes && (
                <p className="flex items-center gap-[7px] sm:gap-2 text-[13px] leading-5 sm:text-sm sm:leading-[22px] font-medium text-muted">
                  <Clock className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-royal" /> Registration closes {formatDate(featured.registration_closes)}
                </p>
              )}
            </div>
            <div className={GRID}>
              {featured.divisions.map(d => (
                <DivisionCard key={d} division={d} tournament={featured} count={counts[d] || 0} />
              ))}
            </div>
          </section>
        )}

        {others.length > 0 && (
          <section>
            <h2 className={`${HEADING} mb-[19px] sm:mb-[22px]`}>{featured ? 'More tournaments' : 'Tournaments'}</h2>
            <div className={GRID}>
              {others.map(t => <TournamentCard key={t.id} tournament={t} />)}
            </div>
          </section>
        )}

        {!loading && !error && !tournaments.length && (
          <EmptyState>No tournaments yet. New ones will appear here as soon as they're announced.</EmptyState>
        )}
      </div>
    </>
  )
}

function HeroSkeleton () {
  return (
    <Loading className="bg-[#00265D]">
      <div className="dh-page !px-5 sm:!px-6 pt-[164px] md:pt-[60px] pb-[26px] md:pb-[70px] space-y-5 [&_span]:!bg-white/15">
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

function DivisionCard ({ division, tournament: t, count }) {
  const max = t.max_teams_per_division
  const full = count >= max
  const accepting = isAcceptingTeams(t) && !full
  const photo = PHOTOS[division] || OTHER_PHOTO
  return (
    <article className="dh-card relative overflow-hidden flex items-center h-[150px] xl:h-[188px] pl-[18px] xl:pl-6">
      <div aria-hidden="true" className="absolute inset-y-0 right-0 w-[155px] xl:w-[194px] bg-navy bg-no-repeat"
        style={{
          clipPath: 'polygon(22.7% 0, 100% 0, 100% 100%, 0 100%)',
          ...(photo.file && { backgroundImage: photoUrl(photo.file), backgroundSize: photo.size, backgroundPosition: photo.position })
        }}>
        {photo.pair && (
          <div className="flex h-full">
            {photo.pair.map(file => (
              <span key={file} className="flex-1 bg-cover" style={{ backgroundImage: photoUrl(file), backgroundPosition: file === 'womens' ? '28% center' : '55% center' }} />
            ))}
          </div>
        )}
      </div>
      <div aria-hidden="true" className="absolute inset-y-0 right-[121px] xl:right-[152px] w-[41px] xl:w-[50px] bg-gold"
        style={{ clipPath: 'polygon(86% 0, 100% 0, 14% 100%, 0 100%)' }} />
      <div className="relative">
        <h3 className="dh-heading text-[27px] leading-[34px] xl:text-[32px] xl:leading-10">{divisionLabel(division)}</h3>
        <p className="flex items-center gap-[5px] pt-[5px] xl:pt-[9px] text-[13px] leading-[22px] font-medium text-muted">
          <b className="text-[15px] text-ink">{count}/{max}</b> Teams Confirmed
        </p>
        <div className="mt-[7px] xl:mt-[9px] w-[170px] max-w-full h-[7px] rounded-[5px] bg-rule overflow-hidden">
          <div className="h-full rounded-[5px] bg-royal" style={{ width: `${Math.min(100, (count / max) * 100)}%` }} />
        </div>
        <Link
          to={accepting ? `/register?tournament=${t.id}&division=${division}` : `/brackets?tournament=${t.id}`}
          className="dh-link gap-2 min-h-[44px] mt-0.5 -mb-3 xl:mt-2.5 text-sm xl:text-[15px] whitespace-nowrap"
        >
          {accepting ? 'Register' : full ? 'Full · Brackets' : 'View brackets'} <ArrowRight size={18} />
        </Link>
      </div>
    </article>
  )
}
