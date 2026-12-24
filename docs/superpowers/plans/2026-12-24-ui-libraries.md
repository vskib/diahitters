# UI Libraries Implementation Plan

**Goal:** Add free motion pieces from UI libraries without changing the site's look.

**Architecture:** Styles go in `src/transitions.css`. Behavior goes in the shared components, so pages barely change. three.js stays out of the main bundle.

**Spec:** `docs/superpowers/specs/2026-12-24-ui-libraries-design.md`

## Global Constraints

- React 18, plain JSX, Prettier style. No new dependencies.
- No motion under `prefers-reduced-motion: reduce`, including pseudo-elements.
- Closed menus must not be reachable by keyboard.

## Review Focus

- X pressed twice, or a save finishing while a pop-up closes: `onClose` runs once.
- A parent that ignores `onClose`: the pop-up must become usable again.
- A switch inside a hidden or resized area: the highlight still sits under the chosen option.
- WebGL missing: the "page not found" page still shows its text and link.
- A menu reopened while it is closing: it stays open.

## Tasks

- [x] **1. Transitions.** `src/transitions.css`; `src/lib/useExit.js` exports `useExit(open, ms = 150) -> { mounted, closing }`; `Modal` animates and exports `ModalCancel({ className, children })`; both menus in `Navbar.jsx` use `useExit`; `ErrorNote` shakes inside a form or dialog.
- [x] **2. Icons.** `src/components/Swap.jsx` exports `CopyIcon({ copied, size })` and `SuccessCheck({ size })`; used in the four copy buttons and in `Submitted`.
- [x] **3. affectUI.** Gliding highlight in `Segmented`; `dh-sheen` on `Skeleton`.
- [x] **4. Glow.** Built, then removed in the second round (see the spec).
- [x] **5. Page not found.** `src/pages/NotFoundPage.jsx` with `src/vendor/elastic-mesh.engine.js` (MIT, two small changes noted in the file), imported on demand; credits for the libraries on the Credits page.
- [x] **6. Check.** Tests, build and formatting; then a browser run, phone and desktop, normal and reduced motion, that covers every line in Review Focus. Requests to the live database are faked in the confirmation test.
