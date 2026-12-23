# Six features implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Forfeits, copying a tournament, result cards, a money report, team history and player stats.

**Architecture:** Rules and access live in SQL functions, as today. Calculations are pure functions in `src/utils`, tested with
`node --test`. Screens extend the current pages and dashboard tabs.

**Tech stack:** React, Tailwind, Supabase. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-23-six-features-design.md`

## Global constraints

- Each SQL file is safe to rerun, keeps data and ends with `notify pgrst, 'reload schema'`.
- Every page still works before its SQL file has been run, and names the missing file to organizers.
- Anonymous visitors never get phone numbers, fees paid, expenses or more than five names per stat category.

## Review focus

- Withdrawn team in double elimination: it drops to a lower match whose opponent is only known later. That match must settle by itself.
- Reopening a forfeited best of 3: finished sets must stay.
- Withdrawn team that finished in its pool's top two: the next team advances instead.
- Spreadsheet cells starting with `=`, `+`, `-` or `@`: shown as text, never run as formulas.
- One captain registering two teams in the same event: they must never be linked as one team.

## Tasks

- [x] **1. Forfeits** — `supabase-updates/16_forfeits.sql`, `src/components/ForfeitModal.jsx`; scoring, bracket, Teams, Score, My Team.
  - `matches.by_forfeit boolean`, `teams.withdrawn_at timestamptz`.
  - `forfeit_match(p_match, p_team)` for scorers; `set_withdrawn(p_team, p_withdrawn)` for admins; internal `award_forfeit`;
    trigger on `matches` settles a match when a withdrawn team is placed in it; `reopen_match` undoes a forfeit without touching sets.
  - JS: `resultText(m)`, `scoreText(m)`; `createKnockoutFromPools(matches, timing, withdrawnIds)`.
  - Tests: `tests/forfeit.db.test.js`, `tests/scoring.test.js`.
- [x] **2. Copy** — `copyTournament(t)` in `src/utils/format.js`; the form edits only when the tournament has an id.
  - Test: dates and id gone, name marked, rules and limits kept.
- [x] **3. Result cards** — `src/utils/resultCard.js` (`matchCard`, `championCard` data; `drawResult` canvas), `ResultCardButton.jsx`.
  - Tests: card data for points, sets, forfeits and champions. Drawing checked in a browser.
- [x] **4. Money** — `17_money.sql`, `src/utils/money.js` (`moneyTotals`, `moneyCsv`), `admin/MoneyTab.jsx`.
  - `teams.fee_amount` set by trigger on approval; `money_entries` readable by admins only.
  - Tests: old fee survives a price change; access; totals; CSV escaping.
- [x] **5. Team history** — `18_team_history.sql`, `src/utils/history.js` (`suggestLinks`, `teamRecord`), `HistoryPage.jsx`, links in Teams.
  - `teams.history_id` shared by linked registrations; `link_teams(p_a, p_b)`, `unlink_team(p_team)`, `dismiss_link(p_a, p_b)`.
  - Tests: suggestions by phone or name, never within one event; record and head-to-head; access.
- [x] **6. Player stats** — `19_player_stats.sql`, `StatSheet.jsx`, leaders on Awards, MVP suggestion in the Awards tab.
  - `stat_sheet(p_match)`, `add_stat(p_match, p_player, p_kind)`, `undo_stat(p_id)`, public `stat_leaders(p_tournament)`,
    admin `mvp_suggestion(p_tournament, p_division)`.
  - Tests: five names at most, ties included; player must be in the match; access.
- [x] **7. Finish** — README, privacy text, all tests, build, browser check at phone and laptop widths.
