import { MIN_PLAYERS } from '../utils/format.js'

const STEPS = [
  ['Register your team', `Pick a division and list your players. You need at least ${MIN_PLAYERS}.`],
  ['Pay the fee', 'Send it by GCash, Maya or bank, then upload your receipt. Your spot is confirmed once an organizer approves it.'],
  ['Show your ticket at the venue', 'Your tracking code opens your ticket, and later your next match, court and time.']
]

const EVENTS = [
  ['Regular tournament', 'Teams play a bracket over one or more days.'],
  ['One Day League (ODL)', 'Teams play everything in a single day.'],
  ['Shuffle Game', 'Come without a team. Players check in on their own and the teams are drawn.']
]

/** Fills the home page while no tournament is taking teams. */
export default function HowToJoin () {
  return (
    <section className="dh-page pt-9 sm:pt-12 grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-x-16 gap-y-10">
      <div>
        <h2 className={HEADING}>How to join</h2>
        <ol className="mt-4 sm:mt-5">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="grid grid-cols-[44px_minmax(0,1fr)] sm:grid-cols-[72px_minmax(0,1fr)] py-4 sm:py-5 border-t border-line">
              <span aria-hidden="true" className="dh-heading text-[40px] sm:text-[56px] !leading-[.9] text-royal">{i + 1}</span>
              <div>
                <h3 className="text-lg leading-6 font-bold">{title}</h3>
                <p className="mt-1 max-w-[56ch] text-[15px] leading-6 text-muted">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div>
        <h2 className={HEADING}>What we play</h2>
        <dl className="mt-4 sm:mt-5">
          {EVENTS.map(([name, text]) => (
            <div key={name} className="py-4 sm:py-5 border-t border-line">
              <dt className="text-lg leading-6 font-bold">{name}</dt>
              <dd className="mt-1 text-[15px] leading-6 text-muted">{text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

const HEADING = 'dh-heading text-[30px] leading-[36px] sm:text-[42px] sm:leading-[48px]'
