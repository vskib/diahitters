import { Link } from 'react-router-dom'
import { ArrowRight } from './icons.js'

const LINKS = [['/about', 'About'], ['/privacy', 'Privacy'], ['/terms', 'Terms'], ['/credits', 'Credits']]

export default function Footer () {
  return (
    <footer className="bg-arena text-white border-t border-white/15">
      <div className="dh-page py-[22px] sm:py-4 flex flex-col-reverse sm:flex-row flex-wrap items-center justify-between gap-x-6 gap-y-1 text-sm leading-[22px] text-white/80">
        <div className="flex flex-col sm:flex-row items-center sm:gap-6">
          <span className="text-xs sm:text-sm">© {new Date().getFullYear()} Diamond Hitters</span>
          <nav aria-label="More" className="flex flex-wrap justify-center gap-x-5 text-xs sm:text-sm">
            {LINKS.map(([to, label]) => (
              <Link key={to} to={to} className="inline-flex items-center min-h-[44px] hover:text-gold hover:underline">{label}</Link>
            ))}
          </nav>
          <span className="text-xs sm:text-sm">
            Developed by <a href="https://www.facebook.com/bikswonkenoon" target="_blank" rel="noreferrer" className="inline-flex items-center min-h-[44px] font-semibold hover:text-gold hover:underline">Kib</a>
          </span>
        </div>
        <span className="flex items-center gap-[7px]">
          Already registered? <Link to="/status" className="dh-link !text-gold min-h-[44px]">Check Status <ArrowRight size={18} /></Link>
        </span>
      </div>
    </footer>
  )
}
