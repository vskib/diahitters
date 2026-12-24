# Animated confirmations with Motion

**Why:** players and organizers should see at a glance that an action went through.

**Decided by the user:** use the Motion library (motion.dev), with these six animations.

| Animation       | Where                                      | What it does                                                 |
| --------------- | ------------------------------------------ | ------------------------------------------------------------ |
| Check           | Team arrived, payment fix sent             | The circle draws, then the check                             |
| Approve         | Payment review                             | The button shows a drawn check, the pop-up closes after 0.7s |
| Reject          | Payment review                             | An X draws in two strokes, then the pop-up closes            |
| Saving to saved | Announcements, awards, money, scorekeepers | The spinner becomes a check for 1.5s                         |
| Delete          | The lists on those same four tabs          | The row fades and the list closes the gap                    |
| Undo            | Undoing an arrival                         | The check rewinds and the button returns                     |

## Limits

- A success animation plays only after the save succeeds. Errors keep the shake.
- Current colors and icons. No confetti, no glow.
- With reduced motion on, the final state shows at once.
- The registration check, copy icons, home page, 3D ball and all saving code stay as they are.

## Approaches

1. **Motion library (chosen).** Handles things leaving the page (Delete, Undo). Adds a download.
2. Plain CSS, like the rest of the site. No download, but leaving animations need timers by hand.

## Builder's calls

- Only Motion's smaller feature set is loaded (`LazyMotion` with `domAnimation`).
- `reducedMotion="user"` would still draw and fade, so `skipAnimations` is used.
- Forms that close or leave the page after saving get no "saved" check, because nobody would see it.

## Second round: pop-ups

**Decided by the user:** more animated actions, shown as a pop-up, for example on success.

- One card in the middle of the screen with an animated icon, a title and a short detail. It goes away after 1.6s.
- `pop(icon, title, detail)` in `src/lib/pop.js` shows it. The 13 icons are in `src/components/ActionPop.jsx`.
- It replaces the 0.7s wait inside the payment review and payment fix buttons, which now close at once.

Builder's calls:

- Only after a save succeeds. Errors keep the shake.
- Clicks go through it, so marking many teams as arrived stays fast. A new action replaces the card.
- Not for things done many times a minute: points, stats, marking shuffle players present, copying.
