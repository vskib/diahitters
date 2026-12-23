const hasSets = m => (m.set_scores || []).length > 0

/** True while the deciding set of a best-of-3 match is played. */
const isThirdSet = m => (m?.set_scores || []).length === 2

/** Points needed to win the set being played, or null without a limit. */
export const pointLimit = (t, m) =>
  t.points_to_win && t.best_of === 3 && isThirdSet(m) ? t.third_set_points : t.points_to_win

/** "First to 21 points, win by 2", or '' when the tournament has no rule to show. */
export function scoringText (t) {
  const points = t.points_to_win ? `irst to ${t.points_to_win} points${t.win_by_two ? ', win by 2' : ''}` : ''
  if (t.best_of !== 3) return points && `F${points}`
  return `Best of 3 sets${points && `: f${points}. The third set goes to ${t.third_set_points}`}`
}

/** True once a score meets the scoring rule of the set being played. Always false without a limit. */
export const isWon = (a, b, t, m) => Boolean(t.points_to_win) &&
  Math.max(a, b) >= pointLimit(t, m) && (t.win_by_two ? Math.abs(a - b) >= 2 : a !== b)

/** A match nobody played because one team didn't show up. */
const isUnplayed = m => Boolean(m.by_forfeit) && !hasSets(m) && !m.score_a && !m.score_b

/** The two big numbers to show: sets won once a best-of-3 match is over, otherwise points. Dashes when nobody played. */
export const mainScore = m => (isUnplayed(m) ? ['–', '–'] : m.status === 'FINISHED' && hasSets(m) ? [m.sets_a, m.sets_b] : [m.score_a, m.score_b])

/** "Sets 1–1 · 25–20, 18–25", or '' for a single-set match or before the first set ends. */
export const setsText = m => (hasSets(m)
  ? `Sets ${m.sets_a}–${m.sets_b} · ${m.set_scores.map(([a, b]) => `${a}–${b}`).join(', ')}` : '')

/** "21–18", or "Forfeit" when nobody played. */
export const scoreText = m => (isUnplayed(m) ? 'Forfeit' : mainScore(m).join('–'))

/** setsText(), and how the match ended when it wasn't played out. */
export const resultText = m => [setsText(m), m.by_forfeit && 'Won by forfeit'].filter(Boolean).join(' · ')

/** Every point each side scored, over all sets. */
export const totalPoints = m => (m.set_scores || []).reduce(([a, b], set) => [a + set[0], b + set[1]], [m.score_a, m.score_b])
