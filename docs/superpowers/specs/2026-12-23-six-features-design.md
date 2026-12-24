# Six more features

Status: approved 2026-12-23.

## Why

No-shows shouldn't hold up a bracket, organizers should see where the money went and set up repeat events
quickly, and fans should have results, records and player stats to follow and share.

## Must not happen

- Existing tournaments, scores or registrations are lost or change meaning.
- Phone numbers or payment details become visible to the public or to scorekeepers.
- Full rosters become public. Exceptions, approved by the owner: scorekeepers see player names and jersey
  numbers on the stats screen only, and the public sees the top five players in each stat category.

## Approaches

1. **One feature at a time on the current screens (chosen).** Each is usable by itself and has its own
   numbered SQL file, from 16, if it needs one.
2. **One big release.** One switch-over, but harder to test and riskier near an event.

## Features, in build order

### 1. Forfeits and withdrawals

- **Forfeit** on a match: pick the team that didn't show. The opponent wins and advances.
- The bracket says "Won by forfeit". Points already played stay; none are invented.
- In pool play it counts as a win with no bonus points.
- **Withdraw team** in Teams forfeits all the team's remaining matches. Finished results stay.
- Reopening a forfeited match undoes the forfeit.

### 2. Copy a tournament

- Opens the create form filled with the old settings and rules. Dates are blank. No teams or matches carry over.

### 3. Result cards

- **Share result** on finished matches and champions makes a picture with logo, teams and score, to save or post.

### 4. Money report

- Admin-only section: fees, refunds, expenses and what's left, per tournament. Downloads as CSV.
- The fee is saved when a team is approved, so later price changes don't alter old totals.

### 5. Team history

- Public page: a team's results, titles and head-to-head records across tournaments.
- The app suggests links between registrations by captain's phone number or team name. An admin confirms each.
  The phone number is never public.

### 6. Player stats

- Separate screen for a stats helper: tap a player, then Ace, Kill or Block, with undo.
- Top five per category on the Awards page.
- The MVP suggestion is the highest total. An admin still chooses.

## Constraints

React, Tailwind and Supabase stay; no new paid services. SQL files are safe to rerun and keep data. The owner
runs them, and pages say which one is missing. New screens match the current look.

## Checking the work

Database and logic tests for each feature, access checked as public, scorekeeper and admin, and a production build.

## Left to the builder

Table, function and component names, spacing and exact wording.
