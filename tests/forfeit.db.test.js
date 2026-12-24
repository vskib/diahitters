import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { createDb } from './db.js'

let ctx
let teams // A, B, C, D
let semi1
let semi2
let final
const call = (who, sql, ...args) => ctx.as(who, `select public.${sql} as r`, args)
const load = id => ctx.one('select * from public.matches where id = $1', [id])
const add = async (round, a, b, next, slot) =>
  (
    await ctx.one(
      `insert into public.matches
  (tournament_id, division, round_name, team_a_id, team_b_id, next_match_id, next_slot)
  values ($1, 'Mens', $2, $3, $4, $5, $6) returning id`,
      [ctx.tournament, round, a, b, next, slot]
    )
  ).id
const win = async (id, a = 25, b = 20) => {
  await call('admin', 'start_match($1, true)', id)
  await ctx.db.query('update public.matches set score_a = $2, score_b = $3 where id = $1', [
    id,
    a,
    b
  ])
  await call('admin', 'finish_match($1)', id)
}

before(async () => {
  ctx = await createDb()
})
beforeEach(async () => {
  await ctx.db.exec(
    'delete from public.matches; delete from public.teams; delete from public.scorekeepers; update public.tournaments set best_of = 1, points_to_win = 25'
  )
  teams = {}
  for (const name of ['A', 'B', 'C', 'D']) {
    teams[name] = (
      await ctx.one(
        `insert into public.teams (tournament_id, tracking_code, team_name, division, captain_name, contact_number,
      payment_method, payment_ref_no, payment_status) values ($1, $2, $2, 'Mens', 'Cap', '0917', 'GCash', $2, 'APPROVED') returning id`,
        [ctx.tournament, name]
      )
    ).id
  }
  final = await add('Final')
  semi1 = await add('Semifinal', teams.A, teams.B, final, 'A')
  semi2 = await add('Semifinal', teams.C, teams.D, final, 'B')
})

test('a no-show sends the opponent through and no points are invented', async () => {
  await call('admin', 'forfeit_match($1, $2)', semi1, teams.A)
  const m = await load(semi1)
  assert.deepEqual(
    [m.status, m.winner_id, m.by_forfeit, m.score_a, m.score_b],
    ['FINISHED', teams.B, true, 0, 0]
  )
  assert.equal((await load(final)).team_a_id, teams.B)
  await assert.rejects(call('admin', 'forfeit_match($1, $2)', semi1, teams.B), /already finished/)
  await assert.rejects(call('admin', 'forfeit_match($1, $2)', semi2, teams.A), /isn't playing/)
  await assert.rejects(call('admin', 'forfeit_match($1, $2)', final, teams.B), /Both teams/)
})

test('reopening a forfeit goes back to not started, or to the score that was played', async () => {
  await call('admin', 'forfeit_match($1, $2)', semi1, teams.A)
  await call('admin', 'reopen_match($1)', semi1)
  let m = await load(semi1)
  assert.deepEqual(
    [m.status, m.winner_id, m.by_forfeit, (await load(final)).team_a_id],
    ['SCHEDULED', null, false, null]
  )

  await ctx.db.exec('update public.tournaments set best_of = 3')
  await win(semi1)
  await ctx.db.query('update public.matches set score_a = 7, score_b = 9 where id = $1', [semi1])
  await call('admin', 'forfeit_match($1, $2)', semi1, teams.A)
  await call('admin', 'reopen_match($1)', semi1)
  m = await load(semi1)
  assert.deepEqual(
    [m.status, m.score_a, m.score_b, m.sets_a, m.set_scores],
    ['LIVE', 7, 9, 1, [[25, 20]]]
  )
})

test('withdrawing forfeits what is left and keeps finished results', async () => {
  await win(semi1)
  await call('admin', 'set_withdrawn($1, true)', teams.A)
  assert.deepEqual(
    [(await load(semi1)).winner_id, (await load(semi1)).by_forfeit],
    [teams.A, false]
  )
  assert.equal((await load(final)).status, 'SCHEDULED') // no opponent yet
  await win(semi2)
  const f = await load(final)
  assert.deepEqual([f.status, f.winner_id, f.by_forfeit], ['FINISHED', teams.C, true])
})

test('an earlier score can still be corrected after an automatic forfeit', async () => {
  await win(semi1)
  await call('admin', 'set_withdrawn($1, true)', teams.A)
  await win(semi2)
  await call('admin', 'reopen_match($1)', semi2)
  let f = await load(final)
  assert.deepEqual(
    [f.status, f.winner_id, f.team_b_id, f.by_forfeit],
    ['SCHEDULED', null, null, false]
  )
  await ctx.db.query('update public.matches set score_a = 0, score_b = 0 where id = $1', [semi2])
  await ctx.db.query('update public.matches set score_a = 20, score_b = 25 where id = $1', [semi2])
  await call('admin', 'finish_match($1)', semi2)
  f = await load(final)
  assert.deepEqual([f.status, f.winner_id], ['FINISHED', teams.D])
})

test('a withdrawn team that drops to the lower bracket forfeits there too', async () => {
  const lowerFinal = await add('Lower Round 2')
  const lower = await add('Lower Round 1', null, null, lowerFinal, 'A')
  await ctx.db.query(
    "update public.matches set loser_next_match_id = $1, loser_next_slot = case when id = $2 then 'A' else 'B' end where id in ($2, $3)",
    [lower, semi1, semi2]
  )
  await call('admin', 'set_withdrawn($1, true)', teams.A)
  assert.deepEqual(
    [(await load(semi1)).winner_id, (await load(lower)).status],
    [teams.B, 'SCHEDULED']
  )
  await win(semi2)
  assert.deepEqual(
    [(await load(lower)).winner_id, (await load(lowerFinal)).team_a_id],
    [teams.D, teams.D]
  )
})

test('two withdrawn teams never leave a match stuck', async () => {
  await win(semi1)
  await call('admin', 'set_withdrawn($1, true)', teams.A)
  await call('admin', 'set_withdrawn($1, true)', teams.C)
  await call('admin', 'set_withdrawn($1, true)', teams.D)
  assert.equal((await load(final)).status, 'FINISHED')
})

test('a withdrawal can be undone, then its forfeits reopened', async () => {
  await call('admin', 'set_withdrawn($1, true)', teams.A)
  await assert.rejects(call('admin', 'reopen_match($1)', semi1), /has withdrawn/)
  await call('admin', 'set_withdrawn($1, false)', teams.A)
  await call('admin', 'reopen_match($1)', semi1)
  assert.equal((await load(semi1)).status, 'SCHEDULED')
})

test('scorekeepers can forfeit and reopen, but only admins withdraw a team', async () => {
  await assert.rejects(call('keeper', 'forfeit_match($1, $2)', semi1, teams.A), /Only organizers/)
  await call('admin', "add_scorekeeper('keeper@example.com')")
  await call('keeper', 'forfeit_match($1, $2)', semi1, teams.A)
  await call('keeper', 'reopen_match($1)', semi1)
  assert.equal((await load(semi1)).status, 'SCHEDULED')
  await assert.rejects(call('keeper', 'set_withdrawn($1, true)', teams.A), /Admins only/)
  for (const who of ['anon', 'keeper', 'admin']) {
    await assert.rejects(call(who, 'award_forfeit($1, $2)', semi1, teams.A), /permission denied/)
  }
  await assert.rejects(call('anon', 'forfeit_match($1, $2)', semi1, teams.A), /Only organizers/)
})
