import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { ArrowRight, LogOut, Menu, Radio, ShieldCheck, X } from './icons.js'
import Logo from './Logo.jsx'

const LINKS = [
  { to: '/', label: 'Tournaments' },
  { to: '/register', label: 'Register' },
  { to: '/team', label: 'My Team' },
  { to: '/brackets', label: 'Live Brackets' },
  { to: '/shuffle', label: 'Shuffle Game' },
  { to: '/awards', label: 'Awards' },
  { to: '/status', label: 'Check Status' },
  { to: '/demo', label: 'Demo' },
  { to: '/about', label: 'About' }
]

/** The public site's header. Signed-in admins get AdminNavbar on the dashboard instead. */
export default function Navbar ({ session, onSignOut }) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  const signOut = () => { close(); onSignOut() }

  return (
    <header className="sticky top-0 z-40 bg-royal text-white dh-safe-top">
      <div className="dh-page h-16 xl:h-20 flex items-center justify-between gap-3">
        <Link to="/" onClick={close} className="flex items-center gap-[9px] xl:gap-3 min-h-[44px]">
          <Logo className="w-[38px] h-[38px] xl:w-12 xl:h-12" />
          <span className="dh-heading text-[17px] leading-7 sm:text-[23px] xl:text-[25px] xl:leading-8 whitespace-nowrap max-[374px]:hidden">
            Diamond <span className="text-gold">Hitters</span>
          </span>
        </Link>

        <nav aria-label="Main" className="hidden xl:flex h-full gap-[18px] 2xl:gap-6">
          {LINKS.map(l => (
            <NavLink
              key={l.to} to={l.to} end
              className={({ isActive }) => `flex items-center h-full pt-1 border-b-4 text-[14px] 2xl:text-[15px] whitespace-nowrap ${
                isActive ? 'border-gold text-gold font-bold' : 'border-transparent font-semibold hover:text-gold'}`}
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden xl:flex items-center gap-1">
          <NavLink
            to="/admin"
            className={({ isActive }) => `inline-flex items-center gap-2 min-h-[44px] px-4 rounded-[10px] border text-[15px] leading-5 font-bold ${
              isActive ? 'bg-gold border-gold text-ink' : 'border-white/60 hover:bg-navy'}`}
          >
            <ShieldCheck size={20} /> Admin
          </NavLink>
          {session && (
            <button type="button" onClick={signOut} aria-label="Sign out" title="Sign out"
              className="grid place-items-center w-11 h-11 rounded-[10px] hover:bg-navy">
              <LogOut size={19} />
            </button>
          )}
        </div>

        <div className="flex xl:hidden items-center gap-2">
          <Link to="/brackets" onClick={close} aria-label="Live brackets" className="flex items-center min-h-[44px]">
            <span className="flex items-center justify-center gap-1.5 w-[72px] h-9 rounded-[10px] bg-gold text-xs font-bold tracking-[0.3px] text-ink">
              <Radio size={17} /> LIVE
            </span>
          </Link>
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu"
            className="grid place-items-center w-11 h-11 rounded-lg hover:bg-navy">
            {open ? <X size={26} /> : <Menu size={26} />}
          </button>
        </div>
      </div>

      {open && (
        <nav aria-label="Mobile" className="xl:hidden flex flex-col gap-1 dh-safe-x pt-0.5 pb-4 max-h-[calc(100dvh-4rem-env(safe-area-inset-top))] overflow-y-auto [&>*]:shrink-0">
          {[...LINKS, { to: '/history', label: 'Team History' }, { to: '/admin', label: 'Admin', icon: ShieldCheck }].map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to} to={to} end onClick={close}
              className={({ isActive }) => `flex items-center gap-2.5 h-12 px-3.5 rounded-[10px] text-[15px] ${
                isActive ? 'bg-navy text-gold font-bold' : 'font-semibold hover:bg-navy'}`}
            >
              {Icon && <Icon size={20} />} <span className="flex-1">{label}</span> <ArrowRight size={17} />
            </NavLink>
          ))}
          {session && (
            <button type="button" onClick={signOut} className="flex items-center gap-2.5 h-12 px-3.5 rounded-[10px] text-[15px] font-semibold hover:bg-navy">
              <LogOut size={20} /> Sign out
            </button>
          )}
        </nav>
      )}
    </header>
  )
}
