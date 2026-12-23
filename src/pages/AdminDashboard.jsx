import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Award, CreditCard, ClipboardPen, GitMerge, Megaphone, Plus, Shuffle, Trophy, Users } from 'lucide-react'
import { useTournaments } from '../lib/useTournaments.js'
import { hasTeams } from '../utils/format.js'
import AnnouncementsTab from '../components/admin/AnnouncementsTab.jsx'
import AwardsTab from '../components/admin/AwardsTab.jsx'
import BracketTab from '../components/admin/BracketTab.jsx'
import PaymentsTab from '../components/admin/PaymentsTab.jsx'
import ScorekeepersTab from '../components/admin/ScorekeepersTab.jsx'
import ShuffleTab from '../components/admin/ShuffleTab.jsx'
import TeamsTab from '../components/admin/TeamsTab.jsx'
import TournamentsTab from '../components/admin/TournamentsTab.jsx'
import CreateTournamentModal from '../components/CreateTournamentModal.jsx'
import { ErrorNote, PageTitle } from '../components/ui.jsx'

const GROUPS = [
  ['Registration', [
    { value: 'payments', label: 'Pending Payments', icon: CreditCard },
    { value: 'teams', label: 'Teams', icon: Users },
    { value: 'tournaments', label: 'Tournaments', icon: Trophy }
  ]],
  ['Game day', [
    { value: 'bracket', label: 'Bracket & Scorekeeper', icon: GitMerge },
    { value: 'shuffle', label: 'Shuffle Game', icon: Shuffle },
    { value: 'news', label: 'Announcements', icon: Megaphone },
    { value: 'awards', label: 'Awards', icon: Award }
  ]],
  ['People', [
    { value: 'scorekeepers', label: 'Scorekeepers', icon: ClipboardPen }
  ]]
]
const TABS = GROUPS.flatMap(([, tabs]) => tabs)

export default function AdminDashboard () {
  // The section is part of the address, so refreshing and the Back button keep your place.
  const [params, setParams] = useSearchParams()
  const { value: tab, label } = TABS.find(t => t.value === params.get('tab')) || TABS[0]
  const setTab = value => { setParams({ tab: value }); window.scrollTo(0, 0) }
  const [editing, setEditing] = useState(null) // null, 'new', or a tournament
  const { tournaments, loading, error, reload } = useTournaments()

  return (
    <div className="dh-page !max-w-[1560px] pt-[19px] pb-10 sm:pt-8 sm:pb-14 lg:grid lg:grid-cols-[262px_minmax(0,1fr)] gap-8 xl:gap-10 items-start">
      <SideMenu tab={tab} onChange={setTab} />
      <div className="min-w-0">
        <PageTitle aside={
          <div className="flex flex-wrap w-full sm:w-auto gap-2.5 sm:gap-3">
            <Link to="/brackets" className="dh-btn-outline dh-btn-sm flex-1 sm:flex-none sm:min-h-[44px] whitespace-nowrap">View live brackets <ArrowRight size={18} /></Link>
            <button type="button" onClick={() => setEditing('new')} className="dh-btn-primary dh-btn-sm flex-1 sm:flex-none sm:min-h-[44px] whitespace-nowrap"><Plus size={18} /> Create tournament</button>
          </div>
        }>
          {label}
        </PageTitle>
        <label className="lg:hidden block mb-5">
          <span className="dh-label">Section</span>
          <select className="dh-input !font-semibold" value={tab} onChange={e => setTab(e.target.value)}>
            {GROUPS.map(([title, tabs]) => (
              <optgroup key={title} label={title}>{tabs.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</optgroup>
            ))}
          </select>
        </label>
        {error && <div className="mb-5"><ErrorNote>{error}</ErrorNote></div>}

        {tab === 'payments' && <PaymentsTab tournaments={tournaments.filter(hasTeams)} />}
        {tab === 'teams' && <TeamsTab tournaments={tournaments.filter(hasTeams)} loading={loading} />}
        {tab === 'bracket' && <BracketTab tournaments={tournaments.filter(hasTeams)} loading={loading} />}
        {tab === 'scorekeepers' && <ScorekeepersTab />}
        {tab === 'shuffle' && <ShuffleTab tournaments={tournaments} loadingEvents={loading} />}
        {tab === 'awards' && <AwardsTab tournaments={tournaments.filter(hasTeams)} loading={loading} />}
        {tab === 'news' && <AnnouncementsTab />}
        {tab === 'tournaments' && <TournamentsTab {...{ tournaments, loading, reload }} onEdit={setEditing} />}

        {editing && (
          <CreateTournamentModal
            tournament={editing === 'new' ? null : editing}
            onClose={() => setEditing(null)}
            onSaved={() => { setEditing(null); setTab('tournaments'); reload() }}
          />
        )}
      </div>
    </div>
  )
}

/** Every section at once on laptops. Phones and tablets get a menu above the page instead. */
function SideMenu ({ tab, onChange }) {
  return (
    <nav aria-label="Dashboard" className="hidden lg:block sticky top-[100px] dh-card p-3 space-y-4">
      {GROUPS.map(([title, tabs]) => (
        <div key={title}>
          <p className="px-3 pb-1 text-[13px] leading-5 font-semibold text-muted">{title}</p>
          {tabs.map(({ value, label, icon: Icon }) => (
            <button key={value} type="button" aria-current={value === tab ? 'page' : undefined} onClick={() => onChange(value)}
              className={`flex items-center gap-2.5 w-full min-h-[44px] px-3 rounded-[9px] text-left text-[15px] leading-5 ${
                value === tab ? 'bg-royal text-white font-bold' : 'font-semibold hover:bg-mist hover:text-royal'}`}>
              <Icon size={19} className="shrink-0" /> {label}
            </button>
          ))}
        </div>
      ))}
    </nav>
  )
}
