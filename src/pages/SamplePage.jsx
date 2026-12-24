import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Award, Calendar, MapPin, Trophy } from '../components/icons.js'
import { divisionLabel, formatWhen, typeLabel } from '../utils/format.js'
import { asDemoResult, SAMPLE, SAMPLE_ODL, sampleAwards, sampleMatches } from '../utils/sample.js'
import BracketView from '../components/BracketView.jsx'
import DivisionAwards from '../components/DivisionAwards.jsx'
import TournamentRules from '../components/TournamentRules.jsx'
import { PageTitle, Segmented, Tabs } from '../components/ui.jsx'

/** Made-up tournaments, so the site can be shown before the first real one. /demo?type=odl opens the ODL. */
export default function SamplePage() {
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState('bracket')
  const type = params.get('type') === 'odl' ? 'odl' : 'regular'
  const tournament = type === 'odl' ? SAMPLE_ODL : SAMPLE
  const matches = useMemo(() => sampleMatches(tournament), [tournament])
  const shared = asDemoResult(tournament)

  return (
    <div className="dh-page pt-[22px] pb-10 sm:pt-10 sm:pb-14">
      <p className="mb-5 sm:mb-7 rounded-[9px] bg-gold px-4 py-3 text-sm leading-[21px] font-semibold text-ink">
        This is a demo. The teams are real PVL clubs, but these matches, scores and awards are made
        up. The clubs aren't connected with Diamond Hitters.{' '}
        <Link to="/credits" className="underline">
          Credits
        </Link>
      </p>
      <PageTitle
        aside={
          <Segmented
            label="Demo"
            value={type}
            onChange={v => setParams(v === 'odl' ? { type: v } : {}, { replace: true })}
            options={[
              { value: 'regular', label: 'Tournament' },
              { value: 'odl', label: 'ODL' }
            ]}
          />
        }
      >
        {tournament.name}
      </PageTitle>
      <div className="flex flex-wrap gap-x-5 gap-y-1.5 mb-3 text-sm leading-[22px] font-medium text-muted">
        <span className="flex items-center gap-2">
          <Calendar size={18} className="shrink-0 text-royal" /> {formatWhen(tournament)}
        </span>
        <span className="flex items-center gap-2">
          <MapPin size={18} className="shrink-0 text-royal" /> {tournament.venue}
        </span>
        <span className="flex items-center gap-2">
          <Trophy size={18} className="shrink-0 text-royal" /> {typeLabel(tournament)} ·{' '}
          {divisionLabel(tournament.divisions[0])} · {tournament.format}
        </span>
      </div>
      <p className="mb-3 text-sm leading-[22px] text-muted">
        <b className="font-semibold text-ink">Note:</b> Tournaments and ODLs both work for men's,
        women's and mixed divisions. The format, scoring and other rules depend on what the
        organizers set for each event.
      </p>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'bracket', label: 'Bracket', icon: Trophy },
          { value: 'awards', label: 'Awards', icon: Award }
        ]}
      />
      {tab === 'bracket' ? (
        <>
          <TournamentRules tournament={tournament} className="mb-5 sm:mb-7" />
          <BracketView key={type} matches={matches} tournament={shared} />
        </>
      ) : (
        <DivisionAwards {...sampleAwards(tournament, matches)} tournament={shared} />
      )}
      <Link to="/" className="dh-link min-h-[44px] mt-6">
        Real tournaments <ArrowRight size={18} />
      </Link>
    </div>
  )
}
