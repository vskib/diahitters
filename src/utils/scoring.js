/** "First to 21 points, win by 2", or '' when the tournament has no limit. */
export const scoringText = t =>
  t.points_to_win ? `First to ${t.points_to_win} points${t.win_by_two ? ', win by 2' : ''}` : ''

/** True once a score meets the tournament's scoring rule. Always false without a limit. */
export const isWon = (a, b, t) => Boolean(t.points_to_win) &&
  Math.max(a, b) >= t.points_to_win && (t.win_by_two ? Math.abs(a - b) >= 2 : a !== b)
