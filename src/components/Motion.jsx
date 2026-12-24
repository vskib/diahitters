import { useState } from 'react'
import {
  AnimatePresence,
  LazyMotion,
  MotionConfig,
  domAnimation,
  useIsPresent,
  useReducedMotion
} from 'motion/react'
import * as m from 'motion/react-m'
import ActionPop from './ActionPop.jsx'
import { Loader2 } from './icons.js'

const EASE = [0.22, 1, 0.36, 1]

/** Motion's own reducedMotion option still fades and draws, so animations are skipped altogether. */
export function MotionRoot({ children }) {
  const reduced = useReducedMotion()
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig skipAnimations={Boolean(reduced)}>
        {children}
        <ActionPop />
      </MotionConfig>
    </LazyMotion>
  )
}

/** One stroke that draws itself, and rewinds when it leaves. Hidden at zero, where round ends show as a dot. */
const stroke = (delay, duration) => ({
  hidden: { pathLength: 0, opacity: 0, transition: { duration: 0.18, ease: 'easeIn' } },
  shown: {
    pathLength: 1,
    opacity: 1,
    transition: { delay, duration, ease: EASE, opacity: { delay, duration: 0.01 } }
  }
})
const CIRCLE = stroke(0, 0.35)
const CHECK = stroke(0.22, 0.3)

/** A circled check that draws itself. */
export function DrawnCheck({ size = 18 }) {
  return (
    <m.svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
      initial="hidden"
      animate="shown"
      exit="hidden"
    >
      <m.circle cx="12" cy="12" r="10" variants={CIRCLE} />
      <m.path d="M7.5 12.5l3 3 6-6.5" variants={CHECK} />
    </m.svg>
  )
}

/** A button's icon: a spinner while saving, then a drawn check once `saved`. */
export function SaveIcon({ icon: Icon, saving, saved, size = 18 }) {
  if (saving) return <Loader2 size={size} className="animate-spin" />
  if (saved) return <DrawnCheck size={size} />
  return <Icon size={size} />
}

/** Swaps between two keyed `Leaving` blocks, one after the other. Still when the page first loads. */
export function SwapBlocks({ children }) {
  return (
    <AnimatePresence initial={false} mode="wait">
      {children}
    </AnimatePresence>
  )
}

/** A block in `SwapBlocks`. Its buttons stop working as soon as it starts to leave. */
export function Leaving({ children, delay = 0, className }) {
  const present = useIsPresent()
  return (
    <m.div
      inert={present ? undefined : ''}
      className={className}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.15 } }}
      exit={{ opacity: 0, transition: { delay, duration: 0.12 } }}
    >
      {children}
    </m.div>
  )
}

/** Opens a gap when it is added, and closes it when it is removed. */
function Row({ children }) {
  const present = useIsPresent()
  return (
    <m.li
      inert={present ? undefined : ''}
      className="overflow-hidden"
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.28, ease: EASE, opacity: { duration: 0.16 } }}
    >
      {children}
    </m.li>
  )
}

/** A card of rows. Rows slide open when added and closed when removed. `empty` waits for the last one to go. */
export function ExitList({ items, itemKey = 'id', empty = null, children }) {
  const [cleared, setCleared] = useState(!items.length)
  if (cleared && items.length) setCleared(false)
  if (cleared && !items.length) return empty
  return (
    <ul className="dh-card divide-y divide-rule">
      <AnimatePresence initial={false} onExitComplete={() => items.length || setCleared(true)}>
        {items.map(item => (
          <Row key={item[itemKey]}>{children(item)}</Row>
        ))}
      </AnimatePresence>
    </ul>
  )
}
