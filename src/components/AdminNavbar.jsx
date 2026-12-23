import { Link, useLocation } from 'react-router-dom'
import { ExternalLink, LogOut } from 'lucide-react'
import Logo from './Logo.jsx'

/** Header of the organizer area. Dark, with no public links, so it can't be mistaken for the viewers' site. */
export default function AdminNavbar ({ isAdmin, email, onSignOut }) {
  // As wide as the page below it: the dashboard has a side menu.
  const wide = useLocation().pathname === '/admin' ? '!max-w-[1560px]' : ''
  const action = 'inline-flex items-center justify-center gap-2 min-w-[44px] min-h-[44px] px-3 sm:px-4 rounded-[9px] text-sm font-semibold whitespace-nowrap hover:bg-white/10'
  return (
    <header className="sticky top-0 z-40 bg-midnight text-white border-b-4 border-gold dh-safe-top">
      <div className={`dh-page ${wide} h-16 flex items-center justify-between gap-3`}>
        <Link to={isAdmin ? '/admin' : '/score'} className="flex items-center gap-2.5 min-h-[44px]">
          <Logo size={38} className="w-[38px] h-[38px]" />
          <span className="dh-heading text-[22px] hidden sm:inline">Diamond Hitters</span>
          <span className="dh-badge bg-gold text-ink">{isAdmin ? 'Admin' : 'Scorekeeper'}</span>
        </Link>
        <div className="flex items-center gap-1">
          <span className="hidden lg:block max-w-[260px] truncate mr-3 text-sm text-slate-300">{email}</span>
          <Link to="/" aria-label="Public site" className={action}><ExternalLink size={17} /> <span className="max-[339px]:hidden">Public site</span></Link>
          <button type="button" onClick={onSignOut} aria-label="Sign out" className={action}>
            <LogOut size={17} /> <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </div>
    </header>
  )
}
