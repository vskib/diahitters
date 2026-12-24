# Eight features

Status: approved 2026-12-23. The owner chose to keep the current design for now, so new features match
the existing screens. The Live courts look is postponed.

## Why

Game day should run without court clashes, stuck registrations or shared admin accounts, and teams
should know when and where they play without asking. The owner asked for all eight features.

## Goals

One reliable schedule, self-service payment fixes, a page for each team, limited scorekeeper access,
best-of-3 matches, a waitlist, a venue screen and better sharing.

## Non-goals

Online payment processing, automatic SMS or email, player accounts, changes to Shuffle Game rules.

## Must not happen

- Existing tournaments, scores or registrations are lost or change meaning.
- Phone numbers, payment details or rosters become visible to the public or to scorekeepers.

## Approaches

1. **Staged, on the current app (chosen).** Four stages, each usable by itself. Problems teams can hit
   now are fixed first. The new look can follow later.
2. **New look first, then features.** Looks finished sooner, but the court clash and stuck payments stay
   longer, and screens get redone when sets and My team arrive.
3. **Everything in one release.** One switch-over, but hard to test and risky near an event.

Look: every new screen uses the current design. Direction A, Live courts, is postponed, not dropped. Mockups: https://claude.ai/artifact/UpmyyDRfMPoFuwFZr1UjkS

## Stage 1: fix what can go wrong now

### 1. One schedule for all divisions

- Creating a bracket takes the tournament's other divisions into account and uses only free courts and times.
- A round still starts only after the division's previous round is over.
- Admins can change a match's court and time without touching scores.
- "Running late" moves every match of a chosen day that hasn't started by a chosen number of minutes.
- A change that puts two matches on one court at once, or a match before one that feeds it, is refused
  with the reason.
- Match length is saved with each match, because divisions can differ. Matches created earlier
  get the time between their division's rounds, or 90 minutes when that can't be told.

### 2. Fix a rejected payment

- The status page shows the reason and a form for a new reference number and screenshot.
- Tracking codes are short enough to guess, so the form also asks for the captain's registered phone
  number. The server checks both and limits repeated wrong attempts.
- The same reference is accepted for that same team. Another team's reference is still refused.
- The team returns to Pending and keeps its code and roster.
- Rejected teams don't hold a spot. If the division has filled up, the page says so.
- Works after registration closes, until the tournament starts.

## Stage 2: My team

### Postponed: Live courts look

- Home during an event: live courts, then what's next. Home between events: the next tournament and its
  open divisions, as now.
- Bottom tabs on phones: Live, My team, Brackets, Events, Shuffle. Awards, registration and status stay
  reachable. Wide screens use a top bar and show courts side by side.
- Existing links and printed QR codes keep working.

### 3. My team

- A captain enters the tracking code once; the device remembers it. Teams can be switched or removed.
- Shows next match, court, time, opponent, ticket, status, results and the road to the final.
- Updates live. Phone numbers and payment details never appear.

## Stage 3: scoring

### 4. Scorekeeper accounts

- Admins add and remove scorekeepers in the dashboard, by the email of an account created in Supabase.
- Scorekeepers can start, score, finish and reopen matches. They see team names only: no payments, phone
  numbers, rosters or settings. The database enforces this, not only the screens.
- They get the tap-to-score screen with undo. Admins can use it too.

### 5. Best-of-3 sets

- Each tournament is one set (the default, as today) or best of 3.
- The third set has its own points target, 15 by default. Win-by-2 applies to every set.
- The match winner is whoever wins two sets. Every set score is kept and shown.
- Pool order: match wins, set difference, point difference, points scored.
- The format can't change once a match in the tournament has started.
- Printed score sheets get room for three sets.

## Stage 4: reach

### 6. Waitlist

- A full division offers "Join the waitlist" with team details and roster, and takes no payment.
- When a spot opens, an admin offers it to the next team. The spot is held for 24 hours, adjustable.
- The team pays through the same form as feature 2. An unpaid offer lapses and frees the spot.
- Nothing is sent automatically. The admin sees the captain's number to call or text, and the team's
  page shows the offer.

### 7. TV scoreboard

- A full-screen page per tournament: live courts, next matches and announcements, readable across a gym.
- Public, no controls, reconnects by itself and shows when it has lost connection.

### 8. Better sharing

- Links show the Diamond Hitters name, picture and description in Messenger and Facebook.
- The app can be added to a phone's home screen with the logo. Scores always need a connection.
- Event-specific previews need support from the web host, because those apps don't run the site's code.
  The site will be hosted on Vercel, which can do this.

## Constraints

- React, Tailwind and Supabase stay. No new paid services.
- Each database change is its own numbered file in `supabase-updates/`, starting at 10, safe to rerun and
  keeping data. The owner runs them. Pages explain what to run when an update is missing.
- The README lists what to rerun after rerunning the base schema, which resets access rules.
- No new athlete photos.

## Checking the work

- Automated tests for scheduling, clash checks, set scoring, pool order and waitlist spots.
- Access checked as public visitor, scorekeeper and admin.
- Each stage tried on phone and wide screens, with a production build, before the next begins.

## Left to the builder

Table and function names, component structure, exact spacing and wording.
