# Action Animations Implementation Plan

**Goal:** six animated confirmations, built with Motion.

**Spec:** docs/superpowers/specs/2026-12-24-action-animations-design.md

## Review Focus

- A failed save shows no check.
- Deleting the last row animates before "nothing here" appears.
- Switching division or tournament does not look like a mass delete.
- Closing a review during the 0.7s hold must not close the next one.
- A row or button that is leaving can't be pressed again.

## Tasks

- [x] `src/components/Motion.jsx`: `MotionRoot`, `DrawnCheck`, `SaveIcon`, `ExitList`, `Leaving`; `src/lib/useLater.js`: `useLater`, `useSaved`. Wrap the app in `src/main.jsx`.
- [x] Approve and Reject: `ReviewPaymentModal.jsx`, `PaymentsTab.jsx`.
- [x] Check and Undo: `TeamsTab.jsx`, `PaymentFixForm.jsx`.
- [x] Saved and Delete: `AnnouncementsTab.jsx`, `AwardsTab.jsx`, `MoneyTab.jsx`, `ScorekeepersTab.jsx`.
- [x] Credit Motion in `src/lib/site.js`.
- [x] Check in a browser against a stand-in database, never the real one. Then tests, build and format check.
