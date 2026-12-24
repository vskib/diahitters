import { Link } from 'react-router-dom'
import { ArrowRight } from './icons.js'

const LINKS = [
  ['/about', 'About'],
  ['/privacy', 'Privacy'],
  ['/terms', 'Terms'],
  ['/credits', 'Credits']
]

export default function Footer() {
  return (
    <footer className="bg-white border-t border-line dh-safe-bottom">
      <div className="dh-page py-1.5 sm:py-4 flex flex-col sm:flex-row flex-wrap items-center justify-between gap-x-6 text-xs sm:text-sm leading-[18px] sm:leading-[22px] text-muted">
        <div className="flex flex-col-reverse sm:flex-row items-center sm:gap-6">
          <span className="sm:order-first">
            © {new Date().getFullYear()} Diamond Hitters
            <span className="sm:hidden">
              {' '}
              · Developed by <Developer />
            </span>
          </span>
          <nav aria-label="More" className="flex justify-center gap-x-3.5 min-[375px]:gap-x-5">
            <Link
              to="/status"
              className="sm:hidden inline-flex items-center min-h-[44px] font-semibold text-royal whitespace-nowrap"
            >
              Check Status
            </Link>
            {LINKS.map(([to, label]) => (
              <Link
                key={to}
                to={to}
                className="inline-flex items-center min-h-[44px] hover:text-royal hover:underline"
              >
                {label}
              </Link>
            ))}
          </nav>
          <span className="hidden sm:inline">
            Developed by <Developer />
          </span>
        </div>
        <span className="hidden sm:flex items-center gap-[7px]">
          Already registered?{' '}
          <Link to="/status" className="dh-link min-h-[44px]">
            Check Status <ArrowRight size={18} />
          </Link>
        </span>
      </div>
    </footer>
  )
}

const Developer = () => (
  <a
    href="https://www.facebook.com/bikswonkenoon"
    target="_blank"
    rel="noreferrer"
    className="inline-flex items-center min-h-[32px] sm:min-h-[44px] font-semibold hover:text-royal hover:underline"
  >
    Kib
  </a>
)
