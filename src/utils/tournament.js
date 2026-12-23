import { MAX_PLAYERS } from './format.js'

const NAME_LIMIT = 80

/** An old tournament's settings and rules for the create form, without its dates. It has no id, so the form creates a new one. */
export function copyTournament ({ id, created_at: _created, ...t }) {
  const mark = ' (copy)'
  return { ...t, name: t.name.slice(0, NAME_LIMIT - mark.length) + mark, date: null, end_date: null, registration_closes: null, status: 'OPEN' }
}

const ODL_POINTS = '25'

/** The form after choosing a type. A new ODL starts with first to 25, win by 2, unless a limit is already set. */
export function withType (form, type, editing) {
  const next = { ...form, type }
  if (editing || type === form.type) return next
  if (type === 'ODL' && !form.points_to_win) return { ...next, points_to_win: ODL_POINTS, win_by_two: true }
  // Leaving ODL takes its limit away again.
  if (form.type === 'ODL' && form.points_to_win === ODL_POINTS) return { ...next, points_to_win: '' }
  return next
}

/** The row to save from the form. source is the tournament being edited (it has an id) or copied, if any. */
export function tournamentRow (form, source) {
  const row = {
    ...form,
    name: form.name.trim(),
    venue: form.venue.trim() || null,
    date: form.date || null,
    end_date: (form.type === 'REGULAR' && form.end_date) || null,
    registration_closes: form.registration_closes || null,
    max_teams_per_division: Number(form.max_teams_per_division),
    registration_fee: Number(form.registration_fee),
    start_time: form.start_time || null,
    max_players_per_team: Number(form.max_players_per_team),
    points_to_win: form.points_to_win ? Number(form.points_to_win) : null,
    third_set_points: Number(form.third_set_points) || 15,
    rules: form.rules.map(r => r.text.trim()).filter(Boolean)
  }
  // These columns come from files 3 to 5 and 13 in supabase-updates. Leave them out while they are unused,
  // so tournaments can still be saved before that file has been run.
  if (source?.type === undefined && row.type === 'REGULAR') delete row.type
  if (source?.rules === undefined && !row.points_to_win && !row.rules.length) {
    delete row.points_to_win
    delete row.win_by_two
    delete row.rules
  }
  if (source?.best_of === undefined && row.best_of === 1) {
    delete row.best_of
    delete row.third_set_points
  }
  const saved = source?.id ? source : {} // what the database already holds for this tournament
  if (!row.start_time && !saved.start_time) delete row.start_time
  if (row.max_players_per_team === (saved.max_players_per_team ?? MAX_PLAYERS)) delete row.max_players_per_team
  return row
}
