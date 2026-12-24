import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { createDb, KEEPER } from './db.js'

let ctx
let match
let final
let teams
const call = (who, sql, ...args) => ctx.as(who, `select public.${sql} as r`, args)
const load = (id = match) => ctx.one('select * from public.matches where id = $1', [id])
async function play(a, b, who = 'admin') {
  await ctx.db.query('update public.matches set score_a = 0, score_b = 0 where id = $1', [match])
  await ctx.db.query('update public.matches set score_a = $2, score_b = $3 where id = $1', [
    match,
    a,
    b
  ])
  await call(who, 'finish_match($1)', match)
}
const format = (bestOf, points = 25) =>
  ctx.db.query(
    'update public.tournaments set best_of = $1, points_to_win = $2, third_set_points = 15',
    [bestOf, points]
  )

before(async () => {
  ctx = await createDb()
})
beforeEach(async () => {
  await ctx.db.query('delete from public.matches')
  await ctx.db.query('delete from public.teams')
  await ctx.db.query('delete from public.scorekeepers')
  teams = []
  for (const name of ['A', 'B']) {
    teams.push(
      (
        await ctx.one(
          `insert into public.teams (tournament_id, tracking_code, team_name, division, captain_name, contact_number,
      payment_method, payment_ref_no, payment_status) values ($1, $2, $2, 'Mens', 'Cap', '0917', 'GCash', $2, 'APPROVED') returning id`,
          [ctx.tournament, name]
        )
      ).id
    )
  }
  final = (
    await ctx.one(
      "insert into public.matches (tournament_id, division, round_name) values ($1, 'Mens', 'Final') returning id",
      [ctx.tournament]
    )
  ).id
  match = (
    await ctx.one(
      `insert into public.matches (tournament_id, division, round_name, team_a_id, team_b_id, next_match_id, next_slot)
    values ($1, 'Mens', 'Semifinal', $2, $3, $4, 'A') returning id`,
      [ctx.tournament, ...teams, final]
    )
  ).id
  await format(1)
  await call('admin', 'start_match($1, true)', match)
})

test('a single-set match works as before', async () => {
  await play(25, 20)
  const m = await load()
  assert.deepEqual(
    [m.status, m.winner_id, m.score_a, m.score_b, m.set_scores],
    ['FINISHED', teams[0], 25, 20, []]
  )
  assert.equal((await load(final)).team_a_id, teams[0])
  await call('admin', 'reopen_match($1)', match)
  assert.deepEqual(
    [(await load()).status, (await load()).score_a, (await load(final)).team_a_id],
    ['LIVE', 25, null]
  )
})

test('best of 3 finishes at two sets and keeps every set', async () => {
  await ctx.db.query("update public.matches set status = 'SCHEDULED'")
  await format(3)
  await call('admin', 'start_match($1, true)', match)
  await play(25, 20)
  await play(18, 25)
  let m = await load()
  assert.deepEqual([m.status, m.sets_a, m.sets_b, m.score_a, m.score_b], ['LIVE', 1, 1, 0, 0])
  await play(13, 15)
  m = await load()
  assert.deepEqual(
    [m.status, m.winner_id, m.sets_a, m.sets_b, m.set_scores],
    [
      'FINISHED',
      teams[1],
      1,
      2,
      [
        [25, 20],
        [18, 25],
        [13, 15]
      ]
    ]
  )
  assert.equal((await load(final)).team_a_id, teams[1])
  await call('admin', 'reopen_match($1)', match)
  m = await load()
  assert.deepEqual(
    [m.status, m.winner_id, m.sets_b, m.score_a, m.score_b, m.set_scores.length],
    ['LIVE', null, 1, 13, 15, 2]
  )
})

test('the third set stops at its own limit, and earlier sets at theirs', async () => {
  await ctx.db.query("update public.matches set status = 'SCHEDULED'")
  await format(3)
  await call('admin', 'start_match($1, true)', match)
  await ctx.db.query('update public.matches set score_a = 15, score_b = 3 where id = $1', [match])
  await call('admin', "bump_score($1, 'A', 1)", match)
  await ctx.db.query(
    'update public.matches set score_a = 0, score_b = 0, sets_a = 1, sets_b = 1 where id = $1',
    [match]
  )
  await ctx.db.query('update public.matches set score_a = 15, score_b = 13 where id = $1', [match])
  await assert.rejects(call('admin', "bump_score($1, 'A', 1)", match), /already won at 15 to 13/)
})

test('a set can be taken back, but not while the next one has points', async () => {
  await ctx.db.query("update public.matches set status = 'SCHEDULED'")
  await format(3)
  await call('admin', 'start_match($1, true)', match)
  await play(25, 20)
  await call('admin', "bump_score($1, 'B', 1)", match)
  await assert.rejects(call('admin', 'undo_set($1)', match), /points first/)
  await call('admin', "bump_score($1, 'B', -1)", match)
  await call('admin', 'undo_set($1)', match)
  const m = await load()
  assert.deepEqual([m.score_a, m.score_b, m.sets_a, m.set_scores], [25, 20, 0, []])
})

test('the number of sets is locked once a match has started', async () => {
  await assert.rejects(format(3), /already started/)
  await ctx.db.query("update public.tournaments set best_of = 1, name = 'Renamed'")
})

test('scorekeepers can score, and nobody else without a role can', async () => {
  await assert.rejects(call('keeper', "bump_score($1, 'A', 1)", match), /Only organizers/)
  await call('admin', "add_scorekeeper(' Keeper@Example.com ')")
  assert.equal((await call('keeper', 'my_role()')).r, 'scorekeeper')
  await call('keeper', "bump_score($1, 'A', 1)", match)
  await call('keeper', 'finish_match($1)', match)
  assert.deepEqual([(await load()).winner_id, (await load(final)).team_a_id], [teams[0], teams[0]])
  await call('keeper', 'reopen_match($1)', match)
  for (const who of ['anon', 'member']) {
    await assert.rejects(call(who, "bump_score($1, 'A', 1)", match), /Only organizers/)
    await assert.rejects(call(who, 'start_match($1, false)', match), /Only organizers/)
  }
  await call('admin', 'remove_scorekeeper($1)', KEEPER)
  await assert.rejects(call('keeper', "bump_score($1, 'A', 1)", match), /Only organizers/)
})

test('scorekeepers see no team details and change nothing else', async () => {
  await call('admin', "add_scorekeeper('keeper@example.com')")
  assert.equal(await ctx.as('keeper', 'select contact_number from public.teams'), undefined)
  assert.equal(await ctx.as('keeper', 'select * from public.team_players'), undefined)
  assert.equal(
    await ctx.as('keeper', "update public.tournaments set name = 'x' returning id"),
    undefined
  )
  assert.equal(
    await ctx.as('keeper', 'update public.matches set court_number = 9 returning id'),
    undefined
  )
  await ctx.as('keeper', "select public.place_team($1, 'A', null)", [match])
  assert.equal((await load()).team_a_id, teams[0])
  await assert.rejects(ctx.as('keeper', 'select * from public.scorekeepers'), /permission denied/)
  for (const sql of [
    "add_scorekeeper('x')",
    'list_scorekeepers()',
    `move_match('${match}', 1, now())`
  ]) {
    await assert.rejects(call('keeper', sql), /Admins only/)
  }
})

test('adding an unknown email or an admin explains why not', async () => {
  await assert.rejects(
    call('admin', "add_scorekeeper('nobody@example.com')"),
    /No account uses that email/
  )
  await assert.rejects(call('admin', "add_scorekeeper('admin@example.com')"), /already keep score/)
})

const point = (id, { who = 'admin', slot = 'A', delta = 1, set = 0, of = match } = {}) =>
  call(who, 'save_point($1, $2, $3, $4, $5)', id, of, slot, delta, set)
const id = n => `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`
const score = async () => {
  const m = await load()
  return [m.score_a, m.score_b]
}

test('a point sent twice counts once', async () => {
  await point(id(1))
  await point(id(1))
  await point(id(2), { slot: 'B' })
  await point(id(3))
  await point(id(4), { delta: -1 })
  assert.deepEqual(await score(), [1, 1])
})

test('a late point never lands in the next set, but a repeat of a saved one is fine', async () => {
  await ctx.db.query("update public.matches set status = 'SCHEDULED'")
  await format(3)
  await call('admin', 'start_match($1, true)', match)
  await point(id(1))
  await call('admin', 'finish_match($1)', match)
  await point(id(1))
  assert.deepEqual(await score(), [0, 0])
  await assert.rejects(point(id(2)), /set has already ended/)
  // A refused point isn't remembered, so it can still be saved for the right set.
  await point(id(2), { set: 1 })
  assert.deepEqual(await score(), [1, 0])
})

test('points are refused once a match is over, won or removed', async () => {
  await ctx.db.query('update public.matches set score_a = 25, score_b = 3 where id = $1', [match])
  await assert.rejects(point(id(1)), /already won/)
  await call('admin', 'finish_match($1)', match)
  await assert.rejects(point(id(1)), /no longer being played/)
  await assert.rejects(point(id(1), { of: id(99) }), /was removed/)
})

test('only people who keep score can save points, and nobody can read the list', async () => {
  await ctx.db.query('insert into public.scorekeepers (user_id) values ($1)', [KEEPER])
  await point(id(1), { who: 'keeper' })
  await assert.rejects(point(id(2), { who: 'member' }), /Only organizers and scorekeepers/)
  await assert.rejects(point(id(2), { who: 'anon' }), /permission denied/)
  await assert.rejects(ctx.as('admin', 'select * from public.saved_points'), /permission denied/)
  assert.deepEqual(await score(), [1, 0])
})
