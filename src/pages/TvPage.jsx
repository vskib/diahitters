import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Megaphone, WifiOff } from '../components/icons.js'
import Logo from '../components/Logo.jsx'
import { StatusBadge } from '../components/ui.jsx'
import { useAnnouncements } from '../lib/useAnnouncements.js'
import { useMatches } from '../lib/useMatches.js'
import { useTournaments } from '../lib/useTournaments.js'
import { matchCode, waitingFor } from '../utils/bracket.js'
import { divisionLabel, formatTime, hasTeams } from '../utils/format.js'
import { setsText } from '../utils/scoring.js'

export default function TvPage() {
  const [params] = useSearchParams()
  const { tournaments: all, error: tournamentError, reload: reloadTournaments } = useTournaments()
  const tournaments = all.filter(hasTeams)
  const tournament =
    tournaments.find(t => t.id === params.get('tournament')) ||
    tournaments.find(t => t.status === 'ONGOING') ||
    tournaments[0]
  const { matches, error, reload } = useMatches(tournament?.id)
  const { announcements, reload: reloadNews } = useAnnouncements()
  const [online, setOnline] = useState(navigator.onLine)
  const [now, setNow] = useState(Date.now())

  // Live updates can drop without notice on venue wifi, so everything is also read again regularly.
  useEffect(() => {
    const refresh = () => {
      setOnline(navigator.onLine)
      setNow(Date.now())
      reload()
      reloadTournaments()
      reloadNews()
    }
    const timer = setInterval(refresh, 15000)
    window.addEventListener('online', refresh)
    window.addEventListener('offline', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('online', refresh)
      window.removeEventListener('offline', refresh)
    }
  }, [reload, reloadTournaments, reloadNews])

  const time = m => (m.scheduled_at ? new Date(m.scheduled_at).getTime() : Infinity)
  const live = matches
    .filter(m => m.status === 'LIVE')
    .sort((a, b) => (a.court_number || 99) - (b.court_number || 99))
  const next = matches
    .filter(m => m.status === 'SCHEDULED')
    .sort((a, b) => time(a) - time(b))
    .slice(0, live.length > 2 ? 4 : 5)
  const name = (m, slot) =>
    (slot === 'A' ? m.team_a : m.team_b)?.team_name ||
    waitingFor(
      m,
      slot,
      matches.filter(x => x.division === m.division)
    )

  return (
    <div className="min-h-screen flex flex-col gap-[2vh] bg-[#00265D] text-white p-[clamp(16px,2vw,44px)]">
      <header className="flex items-center gap-[1.2vw]">
        <Logo className="w-[clamp(44px,4.4vw,90px)] h-[clamp(44px,4.4vw,90px)]" />
        <h1 className="dh-heading flex-1 min-w-0 break-words text-[clamp(24px,3.4vw,72px)]">
          {tournament?.name || 'Diamond Hitters'}
        </h1>
        <p className="shrink-0 text-[clamp(18px,2.2vw,46px)] font-bold tabular-nums">
          {formatTime(now)}
        </p>
      </header>
      {(!online || error || tournamentError) && (
        <p
          role="alert"
          className="flex items-center gap-3 rounded-xl bg-[#C82D39] px-5 py-3 text-[clamp(15px,1.4vw,28px)] font-semibold"
        >
          <WifiOff size={24} className="shrink-0" /> Connection lost. Scores may be out of date.
          Trying again.
        </p>
      )}

      {live.length > 0 ? (
        <section
          aria-label="Live now"
          className={`flex-1 grid gap-[1.6vw] ${live.length > 1 ? 'lg:grid-cols-2' : ''}`}
        >
          {live.map(m => (
            <article
              key={m.id}
              className="flex flex-col rounded-2xl bg-white text-ink overflow-hidden"
            >
              <div className="flex items-center justify-between gap-3 bg-royal text-white px-[1.4vw] py-[1vh] min-h-[52px]">
                <h2 className="dh-heading text-[clamp(22px,2.4vw,50px)]">
                  Court {m.court_number || 'TBA'}
                </h2>
                <span className="text-[clamp(14px,1.3vw,28px)] font-semibold">
                  {divisionLabel(m.division)} {matchCode(m)}
                </span>
                <StatusBadge status="LIVE" />
              </div>
              {[
                ['A', m.score_a],
                ['B', m.score_b]
              ].map(([slot, score]) => (
                <div
                  key={slot}
                  className={`flex-1 flex items-center justify-between gap-4 px-[1.4vw] py-2 ${slot === 'B' ? 'border-t border-line' : ''}`}
                >
                  <span className="min-w-0 break-words text-[clamp(20px,2.5vw,54px)] leading-tight font-bold">
                    {name(m, slot)}
                  </span>
                  <span
                    className={`dh-heading !font-black !leading-none tabular-nums text-royal ${live.length > 2 ? 'text-[clamp(56px,6vw,130px)]' : 'text-[clamp(72px,10vw,220px)]'}`}
                  >
                    {score}
                  </span>
                </div>
              ))}
              {setsText(m) && (
                <p className="border-t border-line bg-mist px-[1.4vw] py-2 text-[clamp(15px,1.5vw,32px)] font-semibold">
                  {setsText(m)}
                </p>
              )}
            </article>
          ))}
        </section>
      ) : (
        <p className="flex-1 grid place-items-center text-center text-[clamp(22px,2.6vw,56px)] font-semibold">
          {next.length ? 'The next matches start soon' : 'No matches to show right now'}
        </p>
      )}

      {next.length > 0 && (
        <section>
          <h2 className="dh-heading text-gold text-[clamp(20px,2vw,42px)]">Up next</h2>
          <ul className="mt-[.6vh] divide-y divide-white/20 text-[clamp(15px,1.5vw,32px)] leading-snug">
            {next.map(m => (
              <li key={m.id} className="flex flex-wrap items-baseline gap-x-[1.6vw] py-[.7vh]">
                <b className="w-[6.2em] shrink-0 tabular-nums">{formatTime(m.scheduled_at)}</b>
                <span className="w-[5em] shrink-0">Court {m.court_number || 'TBA'}</span>
                <span className="flex-1 min-w-[12em] font-semibold break-words">
                  {name(m, 'A')} vs {name(m, 'B')}
                </span>
                <span className="text-[#D6E6FF]">
                  {divisionLabel(m.division)} {matchCode(m)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {announcements.length > 0 && (
        <ul className="rounded-xl bg-gold text-ink px-[1.4vw] py-3 text-[clamp(16px,1.6vw,34px)] font-semibold">
          {announcements.slice(0, 2).map(a => (
            <li key={a.id} className="flex items-start gap-3 break-words">
              <Megaphone className="mt-[.15em] w-[1em] h-[1em] shrink-0" /> {a.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
