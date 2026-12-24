import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Award,
  ClipboardPen,
  CreditCard,
  GitMerge,
  History,
  Megaphone,
  More,
  Plus,
  Shuffle,
  Trophy,
  Users,
  Wallet,
  X
} from '../components/icons.js'
import { useTournaments } from '../lib/useTournaments.js'
import { hasTeams } from '../utils/format.js'
import AnnouncementsTab from '../components/admin/AnnouncementsTab.jsx'
import AwardsTab from '../components/admin/AwardsTab.jsx'
import BracketTab from '../components/admin/BracketTab.jsx'
import HistoryTab from '../components/admin/HistoryTab.jsx'
import MoneyTab from '../components/admin/MoneyTab.jsx'
import PaymentsTab from '../components/admin/PaymentsTab.jsx'
import ScorekeepersTab from '../components/admin/ScorekeepersTab.jsx'
import ShuffleTab from '../components/admin/ShuffleTab.jsx'
import TeamsTab from '../components/admin/TeamsTab.jsx'
import TournamentsTab from '../components/admin/TournamentsTab.jsx'
import CreateTournamentModal from '../components/CreateTournamentModal.jsx'
import { ErrorNote, NavIcon, PageTitle } from '../components/ui.jsx'

const GROUPS = [
  [
    'Registration',
    [
      { value: 'payments', label: 'Pending Payments', icon: CreditCard },
      { value: 'teams', label: 'Teams', icon: Users },
      { value: 'tournaments', label: 'Tournaments', icon: Trophy },
      { value: 'money', label: 'Money Report', icon: Wallet },
      { value: 'history', label: 'Team History', icon: History }
    ]
  ],
  [
    'Game day',
    [
      { value: 'bracket', label: 'Bracket & Scorekeeper', icon: GitMerge },
      { value: 'shuffle', label: 'Shuffle Game', icon: Shuffle },
      { value: 'news', label: 'Announcements', icon: Megaphone },
      { value: 'awards', label: 'Awards', icon: Award }
    ]
  ],
  ['People', [{ value: 'scorekeepers', label: 'Scorekeepers', icon: ClipboardPen }]]
]
const TABS = GROUPS.flatMap(([, tabs]) => tabs)
const BAR = [
  ['payments', 'Payments'],
  ['teams', 'Teams'],
  ['bracket', 'Bracket'],
  ['news', 'News']
]

export default function AdminDashboard() {
  // The section is part of the address, so refreshing and the Back button keep your place.
  const [params, setParams] = useSearchParams()
  const { value: tab, label } = TABS.find(t => t.value === params.get('tab')) || TABS[0]
  const setTab = value => {
    setParams({ tab: value })
    window.scrollTo(0, 0)
  }
  const [editing, setEditing] = useState(null) // null, 'new', or a tournament
  const { tournaments, loading, error, reload } = useTournaments()

  return (
    <div className="dh-page !max-w-[1560px] pt-[19px] pb-28 sm:pt-8 xl:pb-14 xl:grid xl:grid-cols-[262px_minmax(0,1fr)] gap-8 items-start">
      <SideMenu tab={tab} onChange={setTab} />
      <BottomBar tab={tab} onChange={setTab} />
      <div className="min-w-0">
        <PageTitle
          aside={
            <div className="flex flex-wrap w-full sm:w-auto gap-2.5 sm:gap-3">
              <Link
                to="/brackets"
                className="dh-btn-outline dh-btn-sm flex-1 sm:flex-none sm:min-h-[44px] whitespace-nowrap"
              >
                View live brackets <ArrowRight size={18} />
              </Link>
              <button
                type="button"
                onClick={() => setEditing('new')}
                className="dh-btn-primary dh-btn-sm flex-1 sm:flex-none sm:min-h-[44px] whitespace-nowrap"
              >
                <Plus size={18} /> Create tournament
              </button>
            </div>
          }
        >
          {label}
        </PageTitle>
        {error && (
          <div className="mb-5">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}

        <div key={tab} className="t-page">
          {tab === 'payments' && <PaymentsTab tournaments={tournaments} />}
          {tab === 'teams' && (
            <TeamsTab tournaments={tournaments.filter(hasTeams)} loading={loading} />
          )}
          {tab === 'bracket' && (
            <BracketTab tournaments={tournaments.filter(hasTeams)} loading={loading} />
          )}
          {tab === 'money' && <MoneyTab tournaments={tournaments} loading={loading} />}
          {tab === 'history' && <HistoryTab tournaments={tournaments} loading={loading} />}
          {tab === 'scorekeepers' && <ScorekeepersTab />}
          {tab === 'shuffle' && <ShuffleTab tournaments={tournaments} loadingEvents={loading} />}
          {tab === 'awards' && (
            <AwardsTab tournaments={tournaments.filter(hasTeams)} loading={loading} />
          )}
          {tab === 'news' && <AnnouncementsTab />}
          {tab === 'tournaments' && (
            <TournamentsTab {...{ tournaments, loading, reload }} onEdit={setEditing} />
          )}
        </div>

        {editing && (
          <CreateTournamentModal
            tournament={editing === 'new' ? null : editing}
            onClose={() => setEditing(null)}
            onSaved={() => {
              setEditing(null)
              setTab('tournaments')
              reload()
            }}
          />
        )}
      </div>
    </div>
  )
}

function SideMenu({ tab, onChange }) {
  return (
    <nav
      aria-label="Dashboard"
      className="hidden xl:block sticky top-[100px] dh-card p-3 space-y-4"
    >
      {GROUPS.map(([title, tabs]) => (
        <div key={title}>
          <p className="px-3 pb-1 text-[13px] leading-5 font-semibold text-muted">{title}</p>
          {tabs.map(({ value, label, icon }) => (
            <button
              key={value}
              type="button"
              aria-current={value === tab ? 'page' : undefined}
              onClick={() => onChange(value)}
              className={`flex items-center gap-2.5 w-full min-h-[44px] px-3 rounded-[9px] text-left text-[15px] leading-5 ${
                value === tab
                  ? 'bg-royal text-white font-bold'
                  : 'font-semibold hover:bg-mist hover:text-royal'
              }`}
            >
              <NavIcon icon={icon} active={value === tab} size={19} className="shrink-0" /> {label}
            </button>
          ))}
        </div>
      ))}
    </nav>
  )
}

function BottomBar({ tab, onChange }) {
  const sheet = useRef(null)
  const go = value => {
    sheet.current.close()
    onChange(value)
  }
  const items = BAR.map(([value, short]) => ({ ...TABS.find(t => t.value === value), short }))
  const rest = TABS.filter(t => !items.some(i => i.value === t.value))
  const item = active =>
    `relative flex flex-col items-center justify-center gap-1 min-h-[60px] text-xs leading-4 max-[339px]:text-[10px] ${
      active ? 'text-royal font-bold' : 'text-muted font-semibold'
    }`
  const inMore = rest.some(t => t.value === tab)
  const at = inMore ? items.length : items.findIndex(i => i.value === tab)

  return (
    <>
      <nav
        aria-label="Dashboard"
        className="xl:hidden fixed inset-x-0 bottom-0 z-30 bg-white border-t border-line shadow-[0_-4px_16px_rgba(0,19,46,.08)] dh-safe-bottom"
      >
        <div className="relative grid grid-cols-5 max-w-[640px] mx-auto">
          <span
            aria-hidden="true"
            className="absolute top-0 left-0 w-1/5 px-3 transition-transform duration-300"
            style={{ transform: `translateX(${at * 100}%)` }}
          >
            <span className="block h-[3px] rounded-b bg-gold" />
          </span>
          {items.map(({ value, short, icon }) => (
            <button
              key={value}
              type="button"
              aria-current={value === tab ? 'page' : undefined}
              onClick={() => go(value)}
              className={item(value === tab)}
            >
              <NavIcon icon={icon} active={value === tab} size={22} /> {short}
            </button>
          ))}
          <button
            type="button"
            aria-haspopup="dialog"
            aria-current={inMore ? 'page' : undefined}
            onClick={() => sheet.current.showModal()}
            className={item(inMore)}
          >
            <More size={22} /> More
          </button>
        </div>
      </nav>
      <dialog
        ref={sheet}
        aria-label="More sections"
        onClick={e => {
          if (e.target === sheet.current) sheet.current.close()
        }}
        className="t-sheet xl:hidden mt-auto mb-0 mx-auto w-full max-w-[640px] rounded-t-2xl bg-white text-ink dh-safe-bottom backdrop:bg-midnight/70"
      >
        <div className="p-3">
          <div className="flex items-center justify-between pl-3 mb-1">
            <h2 className="text-[19px] leading-[26px] font-bold">More</h2>
            <button
              type="button"
              aria-label="Close"
              onClick={() => sheet.current.close()}
              className="dh-icon-btn"
            >
              <X size={22} />
            </button>
          </div>
          {rest.map(({ value, label, icon }) => (
            <button
              key={value}
              type="button"
              aria-current={value === tab ? 'page' : undefined}
              onClick={() => go(value)}
              className={`flex items-center gap-3 w-full min-h-[52px] px-3 rounded-[9px] text-left text-base ${
                value === tab ? 'bg-royal text-white font-bold' : 'font-semibold hover:bg-mist'
              }`}
            >
              <NavIcon icon={icon} active={value === tab} size={21} className="shrink-0" /> {label}
            </button>
          ))}
        </div>
      </dialog>
    </>
  )
}
