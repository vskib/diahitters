import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Award, Calendar, MapPin, Trophy } from '../components/icons.js'
import { divisionLabel, formatWhen } from '../utils/format.js'
import { SAMPLE, SAMPLE_RESULT, sampleAwards, sampleMatches } from '../utils/sample.js'
import BracketView from '../components/BracketView.jsx'
import DivisionAwards from '../components/DivisionAwards.jsx'
import TournamentRules from '../components/TournamentRules.jsx'
import { PageTitle, Tabs } from '../components/ui.jsx'

/** A made-up tournament, so the site can be shown before the first real one. */
export default function SamplePage () {
  const [tab, setTab] = useState('bracket')
  const matches = useMemo(sampleMatches, [])

  return (
    <div className="dh-page pt-[22px] pb-10 sm:pt-10 sm:pb-14">
      <p className="mb-5 sm:mb-7 rounded-[9px] bg-gold px-4 py-3 text-sm leading-[21px] font-semibold text-ink">
        This is a demo. The teams are real PVL clubs, but these matches, scores and awards are made up. The clubs aren't connected with Diamond Hitters. <Link to="/credits" className="underline">Credits</Link>
      </p>
      <PageTitle>{SAMPLE.name}</PageTitle>
      <div className="flex flex-wrap gap-x-5 gap-y-1.5 mb-3 text-sm leading-[22px] font-medium text-muted">
        <span className="flex items-center gap-2"><Calendar size={18} className="shrink-0 text-royal" /> {formatWhen(SAMPLE)}</span>
        <span className="flex items-center gap-2"><MapPin size={18} className="shrink-0 text-royal" /> {SAMPLE.venue}</span>
        <span className="flex items-center gap-2"><Trophy size={18} className="shrink-0 text-royal" /> {divisionLabel(SAMPLE.divisions[0])} division</span>
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'bracket', label: 'Bracket', icon: Trophy },
        { value: 'awards', label: 'Awards', icon: Award }
      ]} />
      {tab === 'bracket' ? (
        <>
          <TournamentRules tournament={SAMPLE} className="mb-5 sm:mb-7" />
          <BracketView matches={matches} tournament={SAMPLE_RESULT} />
        </>
      ) : <DivisionAwards {...sampleAwards(matches)} tournament={SAMPLE_RESULT} />}
      <Link to="/" className="dh-link min-h-[44px] mt-6">Real tournaments <ArrowRight size={18} /></Link>
    </div>
  )
}
