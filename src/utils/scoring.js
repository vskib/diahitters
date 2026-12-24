const hasSets = m => (m.set_scores || []).length > 0

const isThirdSet = m => (m?.set_scores || []).length === 2

export const pointLimit = (t, m) =>
  t.points_to_win && t.best_of === 3 && isThirdSet(m) ? t.third_set_points : t.points_to_win

export function scoringText(t) {
  const points = t.points_to_win
    ? `irst to ${t.points_to_win} points${t.win_by_two ? ', win by 2' : ''}`
    : ''
  if (t.best_of !== 3) return points && `F${points}`
  return `Best of 3 sets${points && `: f${points}. The third set goes to ${t.third_set_points}`}`
}

export const isWon = (a, b, t, m) =>
  Boolean(t.points_to_win) &&
  Math.max(a, b) >= pointLimit(t, m) &&
  (t.win_by_two ? Math.abs(a - b) >= 2 : a !== b)

const isUnplayed = m => Boolean(m.by_forfeit) && !hasSets(m) && !m.score_a && !m.score_b

/** The two big numbers to show: sets won once a best-of-3 match is over, otherwise points. Dashes when nobody played. */
export const mainScore = m =>
  isUnplayed(m)
    ? ['–', '–']
    : m.status === 'FINISHED' && hasSets(m)
      ? [m.sets_a, m.sets_b]
      : [m.score_a, m.score_b]

export const setsText = m =>
  hasSets(m)
    ? `Sets ${m.sets_a}–${m.sets_b} · ${m.set_scores.map(([a, b]) => `${a}–${b}`).join(', ')}`
    : ''

export const scoreText = m => (isUnplayed(m) ? 'Forfeit' : mainScore(m).join('–'))

export const resultText = m =>
  [setsText(m), m.by_forfeit && 'Won by forfeit'].filter(Boolean).join(' · ')

export const totalPoints = m =>
  (m.set_scores || []).reduce(([a, b], set) => [a + set[0], b + set[1]], [m.score_a, m.score_b])

/** What pop() says when a set or a match is ended at this score. */
export function endPop(m, t, a, b) {
  const [team, sets, others] =
    a > b ? [m.team_a, m.sets_a, m.sets_b] : [m.team_b, m.sets_b, m.sets_a]
  const name = team?.team_name || 'The winner'
  const score = `${Math.max(a, b)}–${Math.min(a, b)}`
  const won = (sets || 0) + 1
  if (t.best_of !== 3) return ['trophy', `${name} wins`, score]
  if (won === 2) return ['trophy', `${name} wins`, `2–${others || 0} in sets`]
  return ['check', `Set ${(m.set_scores?.length || 0) + 1} finished`, `${name} won it ${score}`]
}
