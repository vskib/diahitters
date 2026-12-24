import {
  EFFECT_CREDITS,
  ORGANIZER_CONTACT,
  PHOTO_CREDITS,
  SHOW_ATHLETE_PHOTOS,
  TEAM_CREDITS
} from '../lib/site.js'

const CONTACT = ORGANIZER_CONTACT ? (
  <>
    Contact the organizers at <b className="text-ink">{ORGANIZER_CONTACT}</b>.
  </>
) : (
  'Contact the organizers through the club, or in person at any Diamond Hitters event.'
)

const PAGES = {
  privacy: {
    title: 'Privacy notice',
    intro:
      'What Diamond Hitters collects through this site, why, and who can see it. It is written with the Philippine Data Privacy Act of 2012 (RA 10173) in mind.',
    sections: [
      [
        'What is collected',
        <>
          <p>
            <b>Team registration:</b> team name, division, captain name and contact number, each
            player's name, jersey number and position, when the team arrived on game day, the
            payment method, reference number and screenshot (or that you pay in cash). Organizers
            also record refunds.
          </p>
          <p>
            <b>Matches:</b> results, and each player's aces, kills and blocks when someone records
            them.
          </p>
          <p>
            <b>Shuffle game:</b> the name, contact number, position and skill tier you enter, the
            payment method, reference number and screenshot (or that you pay in cash), whether you
            are present, and your game results.
          </p>
          <p>
            <b>Organizers only:</b> the email address used to sign in.
          </p>
        </>
      ],
      [
        'Why it is used',
        'To register teams, verify payments, contact captains about their registration, check teams in on game day, run brackets and shuffle games, keep event accounts, and show schedules, results, team records and player stats. It is not sold or used for advertising.'
      ],
      [
        'Who can see it',
        <>
          <p>
            Anyone can see approved team names and divisions, brackets and scores, and the names,
            positions, tiers and results of shuffle players. Players who win an award are shown with
            their name and team, and so are the five players with the most aces, kills or blocks in
            each division. Results of the same team in different tournaments may be shown together.
            Organizers use the captain's number to find them, but it is never shown.
          </p>
          <p>
            Anyone with your tracking code can see your team name, tournament, division, player
            count and registration status, including the reason if it was rejected, your place on a
            waitlist, and whether the team has checked in. For a shuffle game, it shows your name,
            position, game, fee and registration status.
          </p>
          <p>
            Scorekeepers can see the names and jersey numbers of the players in a match, to record
            stats. Apart from that, award winners and stat leaders, only signed-in organizers can
            see rosters. Only organizers can see captain names, contact numbers, reference numbers,
            refunds and payment screenshots, for teams and shuffle players alike.
          </p>
        </>
      ],
      [
        'Services involved',
        'The data is stored with Supabase, which hosts the database. The site sets no advertising or tracking cookies. Signing in as an organizer stores a session in that browser. The My Team page stores your tracking code on your device until you remove it.'
      ],
      [
        'Players under 18',
        'Register a minor, for a team or a shuffle game, only with the consent of their parent or guardian.'
      ],
      [
        'Your rights',
        <>
          You can ask to see, correct or delete your data, object to its use, or withdraw your
          consent. Withdrawing before an event may cancel your registration. {CONTACT} You can also
          raise a complaint with the National Privacy Commission.
        </>
      ]
    ]
  },
  terms: {
    title: 'Terms of use',
    intro: 'By registering a team or joining a shuffle game you agree to these terms.',
    sections: [
      [
        'Registration',
        "Give accurate details, and register players only with their permission. A spot is confirmed only once the organizers approve the payment. They may reject a registration that is incomplete, late, a duplicate, or whose payment can't be verified."
      ],
      [
        'Payments',
        'Payments are made outside this site through GCash or a bank, or in cash to the organizers. The site only records the reference number and screenshot you submit. Check the account name before you send money. For refunds or a payment mistake, speak to the organizers. Nothing here limits the rights you have under consumer law.'
      ],
      [
        'Playing',
        'Volleyball carries a risk of injury. Play only if you are fit to, and follow the instructions of the officials and the venue.'
      ],
      [
        'Schedules and results',
        'Courts, times and formats can change. The live bracket is a convenience, and the decision of the officials at the venue is final.'
      ],
      [
        'Fair use of the site',
        "Don't upload unlawful or misleading files, enter other people's details without permission, or try to disrupt the site."
      ],
      ['Contact', CONTACT]
    ]
  },
  credits: {
    title: 'Credits',
    intro:
      'The people, teams and leagues pictured or named on this site are not affiliated with Diamond Hitters and do not sponsor or endorse it or its events. All names, logos and trademarks belong to their owners.',
    sections: [
      ...(SHOW_ATHLETE_PHOTOS
        ? [
            [
              'Photos',
              <>
                <ul className="divide-y divide-rule">
                  {PHOTO_CREDITS.map(({ where, what, by, licence, url }) => (
                    <li key={where} className="py-3">
                      <b className="block text-ink">{what}</b> Photo: {by} · {licence} ·{' '}
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-royal underline"
                      >
                        Source
                      </a>
                      <span className="block">Used for: {where}</span>
                    </li>
                  ))}
                </ul>
                <p>Photos are cropped, and some are tinted, to fit the layout.</p>
              </>
            ]
          ]
        : []),
      [
        'Teams in the demo tournament',
        <>
          <ul className="divide-y divide-rule">
            {TEAM_CREDITS.map(({ league, teams, url }) => (
              <li key={league} className="py-3">
                <b className="block text-ink">{league}</b> {teams} ·{' '}
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-royal underline"
                >
                  Team list
                </a>
              </li>
            ))}
          </ul>
          <p>
            The names belong to the clubs and their owners. They are used only as an example. The
            matches, scores, player numbers and awards in the demo are made up.
          </p>
        </>
      ],
      [
        'Typeface and motion',
        <ul className="divide-y divide-rule">
          {EFFECT_CREDITS.map(({ name, use, url }) => (
            <li key={name} className="py-3">
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-royal underline"
              >
                {name}
              </a>{' '}
              · {use}
            </li>
          ))}
        </ul>
      ],
      [
        'Ask for a removal',
        <>
          If you own a photo or a team name, or appear in a photo, and want it removed, tell us and
          it will be taken down. {CONTACT}
        </>
      ]
    ]
  }
}

export default function LegalPage({ page }) {
  const { title, intro, sections } = PAGES[page]
  return (
    <div className="max-w-[784px] mx-auto px-4 sm:px-6 pt-6 pb-10 sm:pt-10 sm:pb-16">
      <h1 className="dh-h1">{title}</h1>
      <p className="mt-3 text-[15px] leading-6 text-muted">{intro}</p>
      <div className="dh-card mt-6 p-5 sm:p-8 space-y-7">
        {sections.map(([heading, body]) => (
          <section key={heading}>
            <h2 className="text-lg font-bold">{heading}</h2>
            <div className="mt-2 space-y-2.5 text-[15px] leading-6 text-muted">
              {typeof body === 'string' ? <p>{body}</p> : body}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
