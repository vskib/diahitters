import { useEffect, useRef, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { onPop } from '../lib/pop.js'
import { useLater } from '../lib/useLater.js'

const EASE = [0.22, 1, 0.36, 1]
const GREEN = 'bg-[#087A4F] text-white'
const RED = 'bg-[#C82D39] text-white'
const BLUE = 'bg-royal text-white'
const GOLD = 'bg-gold text-ink'

/** Draws the line. Hidden until it starts, because round ends show as a dot. */
const draw = (delay = 0, duration = 0.35) => ({
  hidden: { pathLength: 0, opacity: 0 },
  shown: {
    pathLength: 1,
    opacity: 1,
    transition: {
      delay: 0.12 + delay,
      duration,
      ease: EASE,
      opacity: { delay: 0.12 + delay, duration: 0.01 }
    }
  }
})
/** Moves a part from one place, or through several, to where it rests. */
const move = (from, to, delay = 0, duration = 0.5) => ({
  hidden: from,
  shown: { ...to, transition: { delay: 0.12 + delay, duration, ease: EASE } }
})
const line = (d, delay, duration) => <m.path key={d} d={d} variants={draw(delay, duration)} />

const ICONS = {
  check: [GREEN, line('M5 12.5l4.5 4.5L19 7.5', 0, 0.4)],
  x: [RED, [line('M6.5 6.5l11 11', 0, 0.22), line('M17.5 6.5l-11 11', 0.16, 0.22)]],
  // The lid lifts and shuts.
  trash: [
    RED,
    <>
      <path d="M6 8l1 12h10l1-12M10 12v4.5M14 12v4.5" />
      <m.path
        d="M4 8h16M9.5 8V4.5h5V8"
        style={{ originX: 0, originY: 1 }}
        variants={move({ rotate: 0 }, { rotate: [0, -28, -28, 0] }, 0, 0.7)}
      />
    </>
  ],
  // A medal that swings to a stop.
  award: [
    GOLD,
    <m.g
      style={{ originX: 0.5, originY: 0 }}
      variants={move({ rotate: -24 }, { rotate: [-24, 16, -9, 4, 0] }, 0, 0.9)}
    >
      <path d="M8.8 13.6L7.5 21l4.5-2.5 4.5 2.5-1.3-7.4" />
      <circle cx="12" cy="8.8" r="5.8" />
      {line('M9.8 8.9l1.6 1.6 2.9-3.1', 0.3, 0.3)}
    </m.g>
  ],
  // The cup rises, then its handles draw.
  trophy: [
    GOLD,
    <>
      <m.g variants={move({ y: 6, opacity: 0 }, { y: 0, opacity: 1 }, 0, 0.45)}>
        <path d="M7 4h10v5.5a5 5 0 0 1-10 0zM12 14.5V18M8.5 20.5h7" />
      </m.g>
      {line('M7 6H4v1a3.4 3.4 0 0 0 3.2 3.4', 0.3)}
      {line('M17 6h3v1a3.4 3.4 0 0 1-3.2 3.4', 0.3)}
    </>
  ],
  // Tilts up and sends out two sound waves.
  megaphone: [
    BLUE,
    <>
      <m.path
        d="M3.5 10v4h3l7.5 4V6L6.5 10zM7 14l1.2 5h2.3"
        style={{ originX: 0, originY: 0.5 }}
        variants={move({ rotate: 14 }, { rotate: [14, -10, 0] }, 0, 0.5)}
      />
      {line('M17 9.7a3.4 3.4 0 0 1 0 4.6', 0.25, 0.25)}
      {line('M19.5 7a7.2 7.2 0 0 1 0 10', 0.38, 0.3)}
    </>
  ],
  // A peso coin that flips once.
  coin: [
    GOLD,
    <m.g variants={move({ scaleX: 1 }, { scaleX: [1, 0.05, 1, 0.05, 1] }, 0, 0.8)}>
      <circle cx="12" cy="12" r="9" />
      <path strokeWidth="1.3" d="M9.8 17.5v-11h3a3.3 3.3 0 0 1 0 6.6h-3M7.6 8.7h9M7.6 10.9h9" />
    </m.g>
  ],
  // The minute hand goes round once.
  clock: [
    BLUE,
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 12l3.5 2" />
      <m.path
        d="M12 12V6.5"
        style={{ originX: 0.5, originY: 1 }}
        variants={move({ rotate: -360 }, { rotate: 0 }, 0, 0.8)}
      />
    </>
  ],
  flag: [
    RED,
    <>
      <path d="M6 21V4" />
      <m.path
        d="M6 5h12l-3 4 3 4H6"
        style={{ originX: 0 }}
        variants={move({ scaleX: 0 }, { scaleX: [0, 1.12, 0.94, 1] }, 0, 0.65)}
      />
    </>
  ],
  shuffle: [
    BLUE,
    <>
      {line('M3.5 7H7l9 10h4', 0, 0.45)}
      {line('M3.5 17H7l3-3.3M13 10.3L16 7h4', 0.12, 0.45)}
      {line('M18 4.5L20.5 7 18 9.5', 0.42, 0.18)}
      {line('M18 14.5l2.5 2.5-2.5 2.5', 0.42, 0.18)}
    </>
  ],
  undo: [
    BLUE,
    <>
      {line('M11 20h3a5 5 0 0 0 0-10H5', 0, 0.45)}
      {line('M9 5.5L4.5 10 9 14.5', 0.36, 0.2)}
    </>
  ],
  play: [
    GREEN,
    <m.path
      d="M8 5.5v13l10.5-6.5z"
      variants={move({ x: -9, opacity: 0 }, { x: [-9, 2, 0], opacity: 1 }, 0, 0.45)}
    />
  ],
  person: [
    GREEN,
    <>
      <m.circle
        cx="12"
        cy="8"
        r="3.8"
        variants={move({ y: -5, opacity: 0 }, { y: [-5, 1, 0], opacity: 1 }, 0, 0.4)}
      />
      {line('M4.8 20.5a7.2 7.2 0 0 1 14.4 0', 0.2, 0.4)}
    </>
  ]
}

function Card({ icon, title, detail }) {
  const [tone, art] = ICONS[icon]
  return (
    <m.div
      className="[grid-area:1/1] flex flex-col items-center w-[260px] max-w-[calc(100vw-2rem)] rounded-[20px] border border-line bg-white px-5 pt-6 pb-5 text-center text-ink shadow-[0_16px_48px_rgba(0,19,46,.28)]"
      initial={{ opacity: 0, scale: 0.8, y: 16 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.14 } }}
      transition={{ type: 'spring', stiffness: 420, damping: 24, opacity: { duration: 0.12 } }}
    >
      <span className={`grid place-items-center w-[72px] h-[72px] rounded-full ${tone}`}>
        <m.svg
          aria-hidden="true"
          width="42"
          height="42"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="overflow-visible"
          initial="hidden"
          animate="shown"
        >
          {art}
        </m.svg>
      </span>
      <p className="mt-4 text-lg leading-6 font-bold">{title}</p>
      {detail && (
        <p className="mt-1 max-w-full text-sm leading-5 font-medium text-muted break-words line-clamp-2">
          {detail}
        </p>
      )}
    </m.div>
  )
}

/** The pop-up behind pop(). Clicks go through it, so it never gets in the way of the next action. */
export default function ActionPop() {
  const [action, setAction] = useState(null)
  const box = useRef(null)
  const later = useLater()
  useEffect(
    () =>
      onPop(next => {
        // Shown again each time, so it is above any pop-up opened since. Older browsers use the z-index.
        try {
          box.current.hidePopover()
          box.current.showPopover()
        } catch {}
        setAction(next)
        later(() => setAction(null), 1600)
      }),
    [later]
  )
  return (
    <div
      ref={box}
      popover="manual"
      role="status"
      className="fixed inset-0 z-[60] grid place-items-center w-full h-full max-w-none max-h-none m-0 p-0 border-0 overflow-hidden bg-transparent pointer-events-none print:hidden"
    >
      <AnimatePresence>{action && <Card key={action.id} {...action} />}</AnimatePresence>
    </div>
  )
}
