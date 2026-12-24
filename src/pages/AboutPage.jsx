import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  History,
  Pause,
  Play,
  RotateCcw,
  Shirt as ShirtIcon,
  Users,
  Volume,
  VolumeOff
} from '../components/icons.js'
import Logo from '../components/Logo.jsx'
import { DUTIES, MEMBERS, SHOW_MEMBERS, STORY } from '../about/club.js'
import { createSound } from '../about/sound.js'
import '../about/about.css'

const SOON = 'Coming soon'
const HOLD = 4800 // How long each member stays up, in ms.
const FADE = 420
const HEADING = 'dh-heading text-[28px] leading-[37px] sm:text-[38px] sm:leading-[50px]'
const BUTTON =
  'dh-btn rounded-[10px] !font-bold px-4 min-h-[50px] md:px-6 md:min-h-[56px] md:text-base'
const GOLD = `${BUTTON} bg-gold text-ink hover:bg-yellow-300 md:gap-[22px]`
const GHOST = `${BUTTON} gap-3 border-[1.5px] border-white/90 bg-white/10 hover:bg-white/20`
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function AboutPage() {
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
  const [loud, setLoud] = useState(false)

  const scenes = useRef(null)
  const hero = useRef(null)
  const title = useRef(null)
  const story = useRef(null)
  const members = useRef(null)
  const arenaBox = useRef(null)
  const jerseyBox = useRef(null)
  const arena = useRef(null)
  const jersey = useRef(null)
  const sound = useRef(null)
  const fade = useRef(0)

  const slam = () => {
    if (calm) return
    for (const [i, line] of [...title.current.children].entries()) {
      line.getAnimations().forEach(a => a.cancel())
      line.animate([{ transform: 'translateX(-110vw) skewX(-18deg)' }, { transform: 'none' }], {
        delay: 1500 + i * 110,
        duration: 480,
        easing: 'cubic-bezier(.15,.9,.25,1)',
        fill: 'backwards'
      })
    }
  }
  const replay = () => {
    arena.current?.replay()
    slam()
  }

  // Turning the sound on at the top replays the opening, which nobody could have heard yet.
  const toggleSound = async () => {
    const next = !loud
    setLoud(next)
    try {
      await sound.current.turn(next)
      if (next && hero.current?.getBoundingClientRect().bottom > window.innerHeight / 2) replay()
    } catch (error) {
      console.warn('The sound could not start.', error)
      setLoud(false)
    }
  }

  useEffect(() => {
    let gone = false
    let raf = 0
    let late = false
    sound.current = createSound()
    // On a slow connection, show the title rather than keep people waiting for the 3D.
    const giveUp = setTimeout(() => {
      late = true
      setWaiting(false)
    }, 2500)
    Promise.all([
      import('../about/scene.js'),
      document.fonts.load('italic 900 40px "Barlow Semi Condensed"').catch(() => {})
    ])
      .then(([scene]) => {
        if (gone) return
        arena.current = scene.createArena(
          arenaBox.current,
          { hero: hero.current, story: story.current },
          { still: calm, onStep: setStep, onCue: name => sound.current?.play(name) }
        )
        if (SHOW_MEMBERS)
          jersey.current = scene.createJersey(jerseyBox.current, {
            still: calm,
            onDrag: setDragging
          })
        setReady(true)
        if (!late) slam()
        const loop = now => {
          arena.current.frame(now)
          jersey.current?.frame(now)
          raf = requestAnimationFrame(loop)
        }
        raf = requestAnimationFrame(loop)
      })
      .catch(error => {
        console.warn('The About page is showing without 3D.', error)
        if (!gone) setNo3d(true)
      })
      .finally(() => {
        clearTimeout(giveUp)
        if (!gone) setWaiting(false)
      })

    const watcher = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), {
      threshold: 0.3
    })
    if (SHOW_MEMBERS) watcher.observe(members.current)
    const listener = new IntersectionObserver(([entry]) =>
      sound.current?.show(entry.isIntersecting)
    )
    listener.observe(scenes.current)
    return () => {
      gone = true
      clearTimeout(giveUp)
      clearTimeout(fade.current)
      cancelAnimationFrame(raf)
      watcher.disconnect()
      listener.disconnect()
      sound.current.dispose()
      sound.current = null
      arena.current?.dispose()
      jersey.current?.dispose()
      arena.current = jersey.current = null
    }
  }, [])

  useEffect(() => {
    if (ready) jersey.current?.wear(MEMBERS[at])
  }, [at, ready])

  const show = next => {
    clearTimeout(fade.current)
    setLeaving(true)
    fade.current = setTimeout(
      () => {
        setAt((next + MEMBERS.length) % MEMBERS.length)
        setLeaving(false)
      },
      calm ? 0 : FADE
    )
  }
  const pick = next => {
    setPlaying(false)
    show(next)
  }

  useEffect(() => {
    if (!playing || !seen || dragging) return
    const timer = setTimeout(() => show(at + 1), HOLD)
    return () => clearTimeout(timer)
  }, [playing, seen, dragging, at])

  const member = MEMBERS[at]

  return (
    <div className={`about ${calm || no3d ? 'about-flat' : ''} ${no3d ? 'about-no3d' : ''}`}>
      <div ref={scenes} className="relative">
        <div ref={arenaBox} className="about-arena" aria-hidden="true" />
        <div className="about-over">
          {ready && !calm && (
            <div className="about-sound">
              <div className="dh-page flex justify-end">
                <button
                  type="button"
                  role="switch"
                  aria-checked={loud}
                  aria-label="Sound"
                  title={loud ? 'Turn sound off' : 'Turn sound on'}
                  onClick={toggleSound}
                  className="grid place-items-center w-11 h-11 rounded-[10px] border border-white/60 bg-[#001a40cc] hover:border-gold hover:text-gold"
                >
                  {loud ? <Volume size={22} /> : <VolumeOff size={22} />}
                </button>
              </div>
            </div>
          )}
          <section ref={hero} className="about-hero">
            <div className="dh-page relative pb-7 md:pb-12">
              <div className="flex items-center gap-[9px] md:gap-3 text-[11px] leading-4 md:text-[13px] md:leading-5 font-bold uppercase tracking-[0.15em]">
                <Logo size={36} className="w-[27px] h-[27px] md:w-9 md:h-9" /> About the club
              </div>
              <h1
                ref={title}
                className={`dh-heading !font-black mt-2.5 md:mt-4 about-title ${waiting ? 'waiting' : ''}`}
              >
                <span>Diamond</span>
                <span className="text-gold">Hitters</span>
              </h1>
              <p className="mt-[17px] md:mt-[26px] text-[15px] leading-[21px] md:text-[17px] md:leading-6 font-semibold max-w-[36ch]">
                The club behind the tournaments, and how it all started.
              </p>
              <div className="mt-[22px] md:mt-[34px] flex flex-col md:flex-row gap-3 md:gap-4">
                <Link to="/register" className={GOLD}>
                  Register Your Team <ArrowRight size={21} />
                </Link>
                {SHOW_MEMBERS && (
                  <button
                    type="button"
                    className={GHOST}
                    onClick={() =>
                      members.current.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' })
                    }
                  >
                    Meet the members <ArrowDown size={21} />
                  </button>
                )}
              </div>
              {!calm && !no3d && (
                <button
                  type="button"
                  onClick={replay}
                  className="hidden md:inline-flex items-center gap-2 absolute right-6 bottom-12 min-h-[44px] text-[15px] font-semibold hover:text-gold"
                >
                  <RotateCcw size={18} /> Replay
                </button>
              )}
            </div>
          </section>

          <section ref={story} className="about-story">
            <div className="about-pin">
              <div className="dh-page">
                <p className="dh-eyebrow">
                  <History size={21} className="text-gold" /> Our story
                </p>
                <h2 className={`${HEADING} mt-2`}>How we started</h2>
              </div>
              <ol className="dh-page about-steps">
                {STORY.map((s, i) => (
                  <li key={s.touch} className={i === step ? 'on' : ''}>
                    <h3 className="dh-heading !font-black text-gold text-[clamp(34px,12vw,54px)] md:text-[clamp(40px,5.4vw,76px)] !leading-[1.06]">
                      {s.year || s.touch}
                    </h3>
                    <p className="mt-3 text-[17px] leading-6 md:text-xl font-bold">{s.about}</p>
                    <p className="mt-1 text-[15px] leading-[22px] md:text-[17px] md:leading-7 max-w-[52ch]">
                      {s.text || SOON}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        </div>
      </div>

      {SHOW_MEMBERS && (
        <section
          ref={members}
          className="about-members bg-paper text-ink scroll-mt-16 xl:scroll-mt-20 pt-9 sm:pt-12 pb-10 sm:pb-14"
        >
          <div className="dh-page">
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2 mb-[19px] sm:mb-[22px]">
              <div>
                <p className="dh-eyebrow text-royal">
                  <Users size={21} /> Our team
                </p>
                <h2 className={`${HEADING} mt-1`}>The members</h2>
              </div>
              <p className="about-hint text-sm leading-[22px] font-medium text-muted">
                Drag the jersey to turn it around.
              </p>
            </div>

            <div
              className={`dh-card overflow-hidden grid md:grid-cols-[1.15fr_1fr] [&>*]:min-w-0 ${no3d ? 'md:!grid-cols-1' : ''} ${leaving ? 'about-out' : ''}`}
            >
              <div className="about-stage border-b-4 md:border-b-0 md:border-r-4 border-gold">
                <div ref={jerseyBox} className="about-jersey about-fade" aria-hidden="true" />
              </div>
              <div className="self-center px-[18px] py-6 sm:p-9">
                {member.number != null && (
                  <p
                    className="about-fade dh-heading !font-black text-royal text-[clamp(64px,8vw,104px)] !leading-[.9]"
                    style={{ '--wait': '.15s' }}
                  >
                    {member.number}
                  </p>
                )}
                <h3
                  className="about-fade dh-heading text-[34px] leading-[42px] sm:text-[44px] sm:leading-[54px] break-words"
                  style={{ '--wait': '.3s' }}
                >
                  {member.name || SOON}
                </h3>
                <p
                  className="about-fade flex items-center gap-2 mt-1.5 text-[17px] leading-6 font-bold text-royal"
                  style={{ '--wait': '.65s' }}
                >
                  <ShirtIcon size={20} className="shrink-0" /> {member.role}
                </p>
                <p
                  className="about-fade mt-3 text-[15px] leading-6 text-muted max-w-[42ch] min-h-[3.2em]"
                  style={{ '--wait': '.95s' }}
                >
                  {DUTIES[member.role]}
                  {member.since && ` Member since ${member.since}.`}
                </p>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    className="dh-btn-outline !px-4"
                    onClick={() => pick(at - 1)}
                  >
                    <ArrowLeft size={18} /> Previous
                  </button>
                  <button
                    type="button"
                    className="dh-btn-outline !px-4"
                    onClick={() => pick(at + 1)}
                  >
                    Next <ArrowRight size={18} />
                  </button>
                  <button
                    type="button"
                    className="dh-btn-soft !px-4"
                    onClick={() => setPlaying(!playing)}
                  >
                    {playing ? (
                      <>
                        <Pause size={18} /> Pause
                      </>
                    ) : (
                      <>
                        <Play size={18} /> Play all
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-4 flex gap-2.5 overflow-x-auto p-1 pb-3">
              {MEMBERS.map((m, i) => (
                <button
                  key={i}
                  type="button"
                  aria-current={i === at}
                  onClick={() => pick(i)}
                  className={`flex-[1_0_112px] px-2 py-3 rounded-[9px] border text-[13px] sm:text-sm font-semibold ${
                    i === at
                      ? 'border-royal bg-mist ring-1 ring-inset ring-royal'
                      : 'border-field bg-white hover:border-royal'
                  }`}
                >
                  <Shirt member={m} />
                  {m.name || m.role}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}

function Shirt({ member }) {
  const libero = member.role === 'Libero'
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className="block w-14 mx-auto mb-1">
      <path
        d="M34 7Q50 18 66 7L94 22 85 46 75 41V95H25V41L15 46 6 22Z"
        fill={libero ? '#FFD700' : '#0047AB'}
      />
      {member.number != null && (
        <text
          x="49"
          y="76"
          textAnchor="middle"
          fontSize="46"
          className="font-display italic font-black"
          fill={libero ? '#0F172A' : '#fff'}
        >
          {member.number}
        </text>
      )}
    </svg>
  )
}
