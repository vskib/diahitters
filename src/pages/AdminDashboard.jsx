import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Award, CreditCard, GitMerge, Plus, Shuffle, Trophy } from 'lucide-react'
import { useTournaments } from '../lib/useTournaments.js'
import AwardsTab from '../components/admin/AwardsTab.jsx'
import BracketTab from '../components/admin/BracketTab.jsx'
import PaymentsTab from '../components/admin/PaymentsTab.jsx'
import ShuffleTab from '../components/admin/ShuffleTab.jsx'
import TournamentsTab from '../components/admin/TournamentsTab.jsx'
import CreateTournamentModal from '../components/CreateTournamentModal.jsx'
import { ErrorNote, PageTitle, Tabs } from '../components/ui.jsx'

const TABS = [
  { value: 'payments', label: 'Pending Payments', icon: CreditCard },
  { value: 'bracket', label: 'Bracket & Scorekeeper', icon: GitMerge },
  { value: 'shuffle', label: 'Shuffle Game', icon: Shuffle },
  { value: 'awards', label: 'Awards', icon: Award },
  { value: 'tournaments', label: 'Tournaments', icon: Trophy }
]

export default function AdminDashboard () {
  const [params] = useSearchParams()
  const [tab, setTab] = useState(() => (TABS.some(t => t.value === params.get('tab')) ? params.get('tab') : 'payments'))
  const [editing, setEditing] = useState(null) // null, 'new', or a tournament
  const { tournaments, loading, error, reload } = useTournaments()

  return (
    <div className="dh-page pt-[19px] pb-10 sm:pt-10 sm:pb-14">
      <PageTitle aside={
        <div className="flex flex-wrap w-full sm:w-auto gap-2.5 sm:gap-3">
          <Link to="/brackets" className="dh-btn-outline dh-btn-sm flex-1 sm:flex-none sm:min-h-[44px] whitespace-nowrap">View live brackets <ArrowRight size={18} /></Link>
          <button type="button" onClick={() => setEditing('new')} className="dh-btn-primary dh-btn-sm flex-1 sm:flex-none sm:min-h-[44px] whitespace-nowrap"><Plus size={18} /> Create tournament</button>
        </div>
      }>
        Admin dashboard
      </PageTitle>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {error && <div className="mb-5"><ErrorNote>{error}</ErrorNote></div>}

      {tab === 'payments' && <PaymentsTab tournaments={tournaments} />}
      {tab === 'bracket' && <BracketTab tournaments={tournaments} loading={loading} />}
      {tab === 'shuffle' && <ShuffleTab />}
      {tab === 'awards' && <AwardsTab tournaments={tournaments} loading={loading} />}
      {tab === 'tournaments' && <TournamentsTab {...{ tournaments, loading, reload }} onEdit={setEditing} />}

      {editing && (
        <CreateTournamentModal
          tournament={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); setTab('tournaments'); reload() }}
        />
      )}
    </div>
  )
}
