import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { ChevronDown, LogOut, Menu, Radio, ShieldCheck, X } from './icons.js'
import { useExit } from '../lib/useExit.js'
import Logo from './Logo.jsx'

const LINKS = [
  { to: '/', label: 'Tournaments' },
  { to: '/register', label: 'Register' },
  { to: '/brackets', label: 'Live Brackets' },
  { to: '/team', label: 'My Team' }
]
const MORE = [
  { to: '/awards', label: 'Awards' },
  { to: '/status', label: 'Check Status' },
  { to: '/history', label: 'Team History' },
  { to: '/demo', label: 'Demo' },
  { to: '/about', label: 'About' }
]

const phoneLink = ({ isActive }) =>
  `flex items-center gap-2.5 h-12 px-3.5 rounded-[10px] text-[15px] ${
    isActive ? 'bg-navy text-gold font-bold' : 'font-semibold hover:bg-navy'
  }`

export default function Navbar({ session, onSignOut }) {
  const [open, setOpen] = useState(false)
  const menu = useExit(open)
  const close = () => setOpen(false)
  const signOut = () => {
    close()
    onSignOut()
  }

  return (
    <header className="sticky top-0 z-40 bg-royal text-white dh-safe-top">
      <div className="dh-page h-16 xl:h-20 flex items-center justify-between gap-3">
        <Link to="/" onClick={close} className="flex items-center gap-[9px] xl:gap-3 min-h-[44px]">
          <Logo className="w-[38px] h-[38px] xl:w-12 xl:h-12" />
          <span className="dh-heading text-[17px] leading-7 sm:text-[23px] xl:text-[25px] xl:leading-8 whitespace-nowrap max-[374px]:hidden">
            Diamond <span className="text-gold">Hitters</span>
          </span>
        </Link>

        <nav aria-label="Main" className="hidden xl:flex h-full gap-7 ml-auto mr-3">
          {LINKS.map(l => (
            <NavLink
              key={l.to}
              to={l.to}
              end
              className={({ isActive }) =>
                `flex items-center h-full pt-1 border-b-4 text-[15px] whitespace-nowrap ${
                  isActive
                    ? 'border-gold text-gold font-bold'
                    : 'border-transparent font-semibold hover:text-gold'
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
          <MoreMenu />
        </nav>

        <div className="hidden xl:flex items-center gap-1">
          <NavLink
            to="/admin"
            className={({ isActive }) =>
              `inline-flex items-center gap-2 min-h-[44px] px-4 rounded-[10px] border text-[15px] leading-5 font-bold ${
                isActive ? 'bg-gold border-gold text-ink' : 'border-white/60 hover:bg-navy'
              }`
            }
          >
            <ShieldCheck size={20} /> Admin
          </NavLink>
          {session && (
            <button
              type="button"
              onClick={signOut}
              aria-label="Sign out"
              title="Sign out"
              className="grid place-items-center w-11 h-11 rounded-[10px] hover:bg-navy"
            >
              <LogOut size={19} />
            </button>
          )}
        </div>

        <div className="flex xl:hidden items-center gap-2">
          <Link
            to="/brackets"
            onClick={close}
            aria-label="Live brackets"
            className="flex items-center min-h-[44px]"
          >
            <span className="flex items-center justify-center gap-1.5 w-[72px] h-9 rounded-[10px] bg-gold text-xs font-bold tracking-[0.3px] text-ink">
              <Radio size={17} /> LIVE
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-label="Menu"
            className="grid place-items-center w-11 h-11 rounded-lg hover:bg-navy"
          >
            {open ? <X size={26} /> : <Menu size={26} />}
          </button>
        </div>
      </div>

      {menu.mounted && (
        <div
          className={`t-panel xl:hidden ${menu.closing ? 'is-closing' : ''}`}
          inert={menu.closing ? '' : undefined}
        >
          <div>
            <nav
              aria-label="Mobile"
              className="flex flex-col gap-1 dh-safe-x pt-0.5 pb-4 max-h-[calc(100dvh-4rem-env(safe-area-inset-top))] overflow-y-auto [&>*]:shrink-0"
            >
              {LINKS.map(({ to, label }) => (
                <NavLink key={to} to={to} end onClick={close} className={phoneLink}>
                  <span className="flex-1">{label}</span>
                </NavLink>
              ))}
              <div className="grid grid-cols-2 gap-x-2 my-2 py-2 border-y border-white/20">
                {MORE.map(({ to, label }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end
                    onClick={close}
                    className={({ isActive }) =>
                      `flex items-center min-h-[44px] px-3.5 rounded-[10px] text-sm ${
                        isActive ? 'bg-navy text-gold font-bold' : 'font-medium hover:bg-navy'
                      }`
                    }
                  >
                    {label}
                  </NavLink>
                ))}
              </div>
              <NavLink to="/admin" onClick={close} className={phoneLink}>
                <ShieldCheck size={20} /> Admin
              </NavLink>
              {session && (
                <button
                  type="button"
                  onClick={signOut}
                  className="flex items-center gap-2.5 h-12 px-3.5 rounded-[10px] text-[15px] font-semibold hover:bg-navy"
                >
                  <LogOut size={20} /> Sign out
                </button>
              )}
            </nav>
          </div>
        </div>
      )}
    </header>
  )
}

function MoreMenu() {
  const [open, setOpen] = useState(false)
  const menu = useExit(open)
  const box = useRef(null)
  const button = useRef(null)
  const { pathname } = useLocation()
  const inside = MORE.some(l => l.to === pathname)

  useEffect(() => {
    setOpen(false)
  }, [pathname])
  useEffect(() => {
    if (!open) return
    const outside = e => {
      if (!box.current.contains(e.target)) setOpen(false)
    }
    const escape = e => {
      if (e.key === 'Escape') {
        setOpen(false)
        button.current.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <div ref={box} className="relative h-full">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="more-pages"
        onClick={() => setOpen(!open)}
        className={`flex items-center gap-1.5 h-full pt-1 border-b-4 text-[15px] focus-visible:outline-gold ${
          inside
            ? 'border-gold text-gold font-bold'
            : 'border-transparent font-semibold hover:text-gold'
        }`}
      >
        More{' '}
        <ChevronDown size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {menu.mounted && (
        <div
          id="more-pages"
          inert={menu.closing ? '' : undefined}
          className={`t-dropdown ${menu.closing ? 'is-closing' : ''} absolute right-0 top-full w-52 p-2 bg-white text-ink border border-line rounded-b-[10px] shadow-[0_12px_28px_-8px_rgba(0,19,46,.35)]`}
        >
          {MORE.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center min-h-[44px] px-3 rounded-md text-[15px] hover:bg-mist hover:text-royal ${
                  isActive ? 'text-royal font-bold' : 'font-semibold'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  )
}
