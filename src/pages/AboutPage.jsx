import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowLeft, ArrowRight, Pause, Play, RotateCcw } from '../components/icons.js'
import { DUTIES, MEMBERS, STORY } from '../about/club.js'
import '../about/about.css'

const SOON = 'Coming soon'
const HOLD = 4800 // How long each member stays up, in ms.
const FADE = 420
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function AboutPage () {
  const [calm] = useState(still)
  const [no3d, setNo3d] = useState(false)
  const [waiting, setWaiting] = useState(!calm)
  const [step, setStep] = useState(0)
  const [at, setAt] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const [playing, setPlaying] = useState(!calm)
  const [seen, setSeen] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [ready, setReady] = useState(false)

  const hero = useRef(null)
  const title = useRef(null)
  const story = useRef(null)
  const members = useRef(null)
  const arenaBox = useRef(null)
  const jerseyBox = useRef(null)
  const arena = useRef(null)
  const jersey = useRef(null)
  const fade = useRef(0)

  // The title slides in as the ball hits the diamond.
  const slam = () => {
    if (calm) return
    for (const [i, line] of [...title.current.children].entries()) {
      line.getAnimations().forEach(a => a.cancel())
      line.animate([{ transform: 'translateX(-110vw) skewX(-18deg)' }, { transform: 'none' }],
        { delay: 1500 + i * 110, duration: 480, easing: 'cubic-bezier(.15,.9,.25,1)', fill: 'backwards' })
    }
  }
  const replay = () => { arena.current?.replay(); slam() }

  useEffect(() => {
    let gone = false
    let raf = 0
    let late = false
    // On a slow connection, show the title rather than keep people waiting for the 3D.
    const giveUp = setTimeout(() => { late = true; setWaiting(false) }, 2500)
    Promise.all([
      import('../about/scene.js'),
      document.fonts.load('italic 900 40px "Barlow Semi Condensed"').catch(() => {})
    ]).then(([scene]) => {
      if (gone) return
      arena.current = scene.createArena(arenaBox.current, { hero: hero.current, story: story.current, members: members.current }, { still: calm, onStep: setStep })
      jersey.current = scene.createJersey(jerseyBox.current, { still: calm, onDrag: setDragging })
      setReady(true)
      if (!late) slam()
      const loop = now => {
        arena.current.frame(now)
        jersey.current.frame(now)
        raf = requestAnimationFrame(loop)
      }
      raf = requestAnimationFrame(loop)
    }).catch(error => {
      console.warn('The About page is showing without 3D.', error)
      if (!gone) setNo3d(true)
    }).finally(() => {
      clearTimeout(giveUp)
      if (!gone) setWaiting(false)
    })

    const watcher = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: 0.3 })
    watcher.observe(members.current)
    return () => {
      gone = true
      clearTimeout(giveUp)
      clearTimeout(fade.current)
      cancelAnimationFrame(raf)
      watcher.disconnect()
      arena.current?.dispose()
      jersey.current?.dispose()
      arena.current = jersey.current = null
    }
  }, [])

  useEffect(() => { if (ready) jersey.current?.wear(MEMBERS[at]) }, [at, ready])

  const show = next => {
    clearTimeout(fade.current)
    setLeaving(true)
    fade.current = setTimeout(() => {
      setAt((next + MEMBERS.length) % MEMBERS.length)
      setLeaving(false)
    }, calm ? 0 : FADE)
  }
  const pick = next => { setPlaying(false); show(next) }

  useEffect(() => {
    if (!playing || !seen || dragging) return
    const timer = setTimeout(() => show(at + 1), HOLD)
    return () => clearTimeout(timer)
  }, [playing, seen, dragging, at])

  const member = MEMBERS[at]

  return (
    <div className={`about ${calm || no3d ? 'about-flat' : ''} ${no3d ? 'about-no3d' : ''}`}>
      <div className="relative">
        <div ref={arenaBox} className="about-arena" aria-hidden="true" />
        <div className="about-over">
          <section ref={hero} className="about-hero">
            <div className="dh-page relative pb-7 md:pb-12">
              <h1 ref={title} className={`dh-heading about-title ${waiting ? 'waiting' : ''}`}>
                <span>Diamond</span><span className="text-gold">Hitters</span>
              </h1>
              <p className="mt-4 md:mt-6 text-lg md:text-xl max-w-[32ch]">Meet the team behind the tournaments, and how it all started.</p>
              <div className="mt-5 md:mt-7 flex flex-col sm:flex-row gap-3">
                <Link to="/register" className="dh-btn-gold md:px-6 md:min-h-[54px] md:text-base">Register Your Team <ArrowRight size={21} /></Link>
                <button type="button" className="dh-btn-ghost md:px-6 md:min-h-[54px] md:text-base"
                  onClick={() => members.current.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' })}>
                  Meet the members <ArrowDown size={20} />
                </button>
              </div>
              {!calm && !no3d && (
                <button type="button" onClick={replay}
                  className="hidden md:inline-flex items-center absolute right-6 bottom-12 gap-2 min-h-[44px] font-semibold hover:text-gold">
                  <RotateCcw size={19} /> Replay
                </button>
              )}
            </div>
          </section>

          <section ref={story} className="about-story">
            <div className="about-pin">
              <div className="dh-page"><h2 className="dh-heading">How we started</h2></div>
              <ol className="dh-page about-steps">
                {STORY.map((s, i) => (
                  <li key={s.touch} className={i === step ? 'on' : ''}>
                    <h3 className="dh-heading text-gold text-[clamp(48px,8vw,104px)] !leading-none">{s.year || s.touch}</h3>
                    <p className="mt-3 text-lg md:text-xl font-bold">{s.about}</p>
                    <p className="mt-1 text-base md:text-lg max-w-[52ch]">{s.text || SOON}</p>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        </div>
      </div>

      <section ref={members} className="about-members scroll-mt-16 xl:scroll-mt-20 py-12 md:py-14">
        <div className="dh-page">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
            <h2 className="dh-heading">The members</h2>
            <p className="about-hint">Drag the jersey to turn it around.</p>
          </div>

          <div className={`grid md:grid-cols-[1.15fr_1fr] items-center gap-3 md:gap-6 [&>*]:min-w-0 ${leaving ? 'about-out' : ''}`}>
            <div ref={jerseyBox} className="about-jersey about-fade" aria-hidden="true" />
            <div>
              {member.number != null && (
                <p className="about-fade dh-heading text-gold text-[clamp(88px,12vw,160px)] !leading-[.85]" style={{ '--wait': '.15s' }}>{member.number}</p>
              )}
              <h3 className="about-fade dh-heading text-[clamp(40px,5.4vw,72px)] !leading-none break-words" style={{ '--wait': '.3s' }}>{member.name || SOON}</h3>
              <p className="about-fade mt-2.5 text-[22px] md:text-[26px] leading-8 font-bold text-gold" style={{ '--wait': '.65s' }}>{member.role}</p>
              <p className="about-fade mt-3 md:text-lg max-w-[42ch] min-h-[3.2em]" style={{ '--wait': '.95s' }}>
                {DUTIES[member.role]}{member.since && ` Member since ${member.since}.`}
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <button type="button" className="dh-btn-ghost max-sm:px-3.5 max-sm:gap-1.5" onClick={() => pick(at - 1)}><ArrowLeft size={19} /> Previous</button>
                <button type="button" className="dh-btn-ghost max-sm:px-3.5 max-sm:gap-1.5" onClick={() => pick(at + 1)}>Next <ArrowRight size={19} /></button>
                <button type="button" className="dh-btn-ghost max-sm:px-3.5 max-sm:gap-1.5" onClick={() => setPlaying(!playing)}>{playing ? <><Pause size={18} /> Pause</> : <><Play size={18} /> Play all</>}</button>
              </div>
            </div>
          </div>

          <div className="mt-6 flex gap-2 overflow-x-auto p-1 pb-3">
            {MEMBERS.map((m, i) => (
              <button key={i} type="button" aria-current={i === at} onClick={() => pick(i)}
                className={`flex-[1_0_92px] p-2 border-b-4 text-sm font-semibold transition-opacity hover:opacity-100 ${i === at ? 'border-gold' : 'border-transparent opacity-70'}`}>
                <Shirt member={m} />
                {m.name || m.role}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-gold text-ink py-14 md:py-20">
        <div className="dh-page flex flex-wrap items-center justify-between gap-7">
          <h2 className="dh-heading">Play with us</h2>
          <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
            <Link to="/register" className="dh-btn-primary">Register Your Team <ArrowRight size={20} /></Link>
            <Link to="/" className="dh-btn border border-ink hover:bg-ink hover:text-white">View tournaments <ArrowRight size={20} /></Link>
          </div>
        </div>
      </section>
    </div>
  )
}

function Shirt ({ member }) {
  const libero = member.role === 'Libero'
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className="block w-14 mx-auto mb-1">
      <path d="M34 7Q50 18 66 7L94 22 85 46 75 41V95H25V41L15 46 6 22Z" fill={libero ? '#f6c31c' : '#1a62d6'} />
      {member.number != null && (
        <text x="49" y="76" textAnchor="middle" fontSize="46" className="font-display italic font-black" fill={libero ? '#001a40' : '#fff'}>{member.number}</text>
      )}
    </svg>
  )
}
