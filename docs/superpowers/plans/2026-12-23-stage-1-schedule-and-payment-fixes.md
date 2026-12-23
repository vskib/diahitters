# Stage 1: Schedule and Payment Fixes Implementation Plan

> **For agentic workers:** use superpowers:executing-plans to implement this plan task by task.

**Goal:** No two matches share a court at the same time, admins can move matches, and rejected teams can fix their payment.

**Architecture:** Pure scheduling code places matches around courts already booked. Postgres functions refuse
clashing changes, so two admins can't create one. A public function checks the captain's phone before a payment is replaced.

**Tech Stack:** React, Tailwind, Supabase; `node --test` with PGlite (dev only) for the SQL.

**Spec:** docs/superpowers/specs/2026-12-23-eight-features-design.md

## Global Constraints

- Match the current design. Reuse `dh-*` classes and `ui.jsx`.
- New numbered SQL files from 10, safe to rerun, keeping data. Pages say what to run when one is missing.
- Times are Philippine time. Finished matches never block a court.

## Review Focus

- Tournament that already has clashes: fixing one match, or "Running late", must still work.
- Several-day tournament: running late today must not move tomorrow.
- Phone typed as +63 917… and stored as 0917…: must match. A blank number must never match.
- Wrong phone attempts must be counted even though the request fails.
- Division filled up, or tournament started, since the rejection: a clear message, nothing changed.

### Task 1: Placing and checking matches

**Files:** create `src/utils/schedule.js`, `tests/schedule.test.js`; modify `src/utils/bracket.js`, `package.json`

**Produces:** `placeMatches(rows, { start, courts, minutes, booked })`, `bookings(matches)`, `findClashes(matches)`;
rows gain `duration_minutes`; `createBracket` and `createKnockoutFromPools` pass `booked` through.

- [x] Tests: unchanged result with nothing booked; second division avoids the first; rounds stay in order; finished matches ignored
- [x] See them fail, implement, see them pass

### Task 2: Schedule rules in the database

**Files:** create `supabase-updates/10_schedule.sql`, `tests/db.js`, `tests/schedule.db.test.js`

**Produces:** `matches.duration_minutes`; `move_match(p_match, p_court, p_at)`;
`delay_matches(p_tournament, p_day, p_minutes) returns int`; `replace_matches` refuses clashes

- [x] Tests: move works; clash refused; before feeder refused; non-admin refused; Review Focus 1 and 2; file reruns
- [x] See them fail, implement, see them pass

### Task 3: Schedule controls for admins

**Files:** create `src/components/admin/ScheduleModals.jsx`; modify `src/components/admin/BracketTab.jsx`, `src/utils/format.js`

- [x] "Change time" on unfinished matches, "Running late", and a warning that lists existing clashes
- [x] Production build passes

### Task 4: Payment fix in the database

**Files:** create `supabase-updates/11_payment_fix.sql`, `tests/payment.db.test.js`

**Produces:** `payment_fix_info(p_code) returns (fee, problem)`;
`resubmit_payment(p_code, p_contact, p_method, p_ref_no, p_screenshot_path) returns text`
(`OK`, `WRONG_DETAILS`, `TOO_MANY`). Five wrong attempts per code per hour.

- [x] Tests: success keeps code and roster; own reference allowed, another team's refused; Review Focus 3 to 5; public can't read attempts
- [x] See them fail, implement, see them pass

### Task 5: Payment fix form

**Files:** create `src/components/PaymentFields.jsx`, `src/components/PaymentFixForm.jsx`; modify `RegisterPage.jsx`,
`StatusPage.jsx`, `ReviewPaymentModal.jsx`, `README.md`

- [x] Move wallet, reference and screenshot fields out of registration and reuse them
- [x] Form for rejected teams; admins see the earlier rejection reason
- [x] Build, all tests, and a look at each changed screen on phone and wide sizes
