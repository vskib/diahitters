import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { createDb } from './db.js'

let ctx
const call = (who, sql, ...args) => ctx.as(who, `select public.${sql} as r`, args)
let n = 0
const addTeam = async (tournament, name, status = 'APPROVED') =>
  (
    await ctx.one(
      `insert into public.teams (tournament_id, tracking_code, team_name,
  division, captain_name, contact_number, payment_method, payment_ref_no, payment_status)
  values ($1, $2, $3, 'Mens', 'Cap', '0917', 'GCash', $2, $4) returning id`,
      [tournament, `R${++n}`, name, status]
    )
  ).id
const addTournament = async name =>
  (
    await ctx.one(
      'insert into public.tournaments (name, registration_fee) values ($1, 500) returning id',
      [name]
    )
  ).id
const fee = async id =>
  (await ctx.one('select fee_amount::float as f from public.teams where id = $1', [id])).f

before(async () => {
  ctx = await createDb()
  await call('admin', "add_scorekeeper('keeper@example.com')")
})

test('the fee is saved on approval and survives a price change and a rerun', async () => {
  const t = await addTournament('Money')
  const team = await addTeam(t, 'Payers', 'PENDING')
  assert.equal(await fee(team), null)
  await ctx.as('admin', "update public.teams set payment_status = 'APPROVED' where id = $1", [team])
  assert.equal(await fee(team), 500)
  await ctx.db.query('update public.tournaments set registration_fee = 900 where id = $1', [t])
  await ctx.rerun('17_money.sql')
  assert.equal(await fee(team), 500)

  await ctx.as(
    'admin',
    "insert into public.money_entries (tournament_id, kind, amount, note, team_id) values ($1, 'REFUND', 200, 'Injury', $2)",
    [t, team]
  )
  await assert.rejects(
    ctx.as('admin', "update public.teams set payment_status = 'REJECTED' where id = $1", [team]),
    /Remove the refund first/
  )
  await ctx.db.exec('delete from public.money_entries')
  await ctx.as('admin', "update public.teams set payment_status = 'REJECTED' where id = $1", [team])
  assert.equal(await fee(team), null)
})

test('only admins see or change money', async () => {
  const t = await addTournament('Private')
  await ctx.as(
    'admin',
    "insert into public.money_entries (tournament_id, kind, amount, note) values ($1, 'EXPENSE', 50, 'Balls')",
    [t]
  )
  await assert.rejects(ctx.as('anon', 'select * from public.money_entries'), /permission denied/)
  await assert.rejects(ctx.as('anon', 'select fee_amount from public.teams'), /permission denied/)
  for (const who of ['keeper', 'member']) {
    assert.equal(await ctx.as(who, 'select * from public.money_entries'), undefined)
    await assert.rejects(
      ctx.as(
        who,
        "insert into public.money_entries (tournament_id, kind, amount, note) values ($1, 'EXPENSE', 1, 'x')",
        [t]
      ),
      /row-level security/
    )
  }
  await assert.rejects(
    ctx.as(
      'admin',
      "insert into public.money_entries (tournament_id, kind, amount, note) values ($1, 'EXPENSE', -5, 'x')",
      [t]
    ),
    /check constraint/
  )
})

test('links join whole groups, but never two teams of one tournament', async () => {
  const [t1, t2, t3] = [
    await addTournament('H1'),
    await addTournament('H2'),
    await addTournament('H3')
  ]
  const [a1, a2, b, c] = [
    await addTeam(t1, 'A1'),
    await addTeam(t1, 'A2'),
    await addTeam(t2, 'B'),
    await addTeam(t3, 'C')
  ]
  const history = async id =>
    (await ctx.one('select history_id from public.teams where id = $1', [id])).history_id
  await call('admin', 'link_teams($1, $2)', a1, b)
  await assert.rejects(call('admin', 'link_teams($1, $2)', a2, b), /same tournament/)
  assert.equal(await history(a2), null)
  await call('admin', 'link_teams($1, $2)', a2, c)
  await assert.rejects(call('admin', 'link_teams($1, $2)', b, c), /same tournament/)
  assert.notEqual(await history(b), await history(c))
  await call('admin', 'unlink_team($1)', a2)
  assert.deepEqual([await history(a2), await history(c)], [null, null])
  await call('admin', 'link_teams($1, $2)', c, b)
  assert.equal(await history(a1), await history(c))
  assert.ok(
    (await ctx.as('anon', 'select history_id from public.teams where id = $1', [a1])).history_id
  )
  await assert.rejects(
    ctx.as('anon', 'select contact_number, history_id from public.teams'),
    /permission denied/
  )
  for (const who of ['anon', 'keeper']) {
    await assert.rejects(call(who, 'link_teams($1, $2)', a1, b), /Admins only/)
    await assert.rejects(call(who, 'unlink_team($1)', a1), /Admins only/)
  }
  await assert.rejects(
    ctx.as('anon', 'select * from public.team_link_dismissals'),
    /permission denied/
  )
})

test('stats: recording, undo, leaders and access', async () => {
  const t = await addTournament('Stats')
  const [a, b, other] = [
    await addTeam(t, 'Aces'),
    await addTeam(t, 'Blocks'),
    await addTeam(t, 'Others')
  ]
  const player = async (team, name, number) =>
    (
      await ctx.one(
        'insert into public.team_players (team_id, player_name, jersey_number) values ($1, $2, $3) returning id',
        [team, name, number]
      )
    ).id
  const players = []
  for (let i = 0; i < 7; i++) players.push(await player(i % 2 ? b : a, `P${i}`, i))
  const outsider = await player(other, 'Outsider', 1)
  const match = (
    await ctx.one(
      `insert into public.matches (tournament_id, division, round_name, team_a_id, team_b_id)
    values ($1, 'Mens', 'Final', $2, $3) returning id`,
      [t, a, b]
    )
  ).id

  await assert.rejects(
    call('keeper', "add_stat($1, $2, 'ACE')", match, players[0]),
    /hasn't started/
  )
  await call('keeper', 'start_match($1, true)', match)
  for (const p of players) await call('keeper', "add_stat($1, $2, 'KILL')", match, p)
  await call('keeper', "add_stat($1, $2, 'KILL')", match, players[6])
  await call('keeper', "add_stat($1, $2, 'ACE')", match, players[6])
  await assert.rejects(
    call('keeper', "add_stat($1, $2, 'ACE')", match, outsider),
    /isn't in this match/
  )
  await assert.rejects(
    call('keeper', "add_stat($1, $2, 'DIG')", match, players[0]),
    /check constraint/
  )

  const sheet = (await call('keeper', 'stat_sheet($1)', match)).r
  assert.equal(sheet.players.length, 7)
  assert.deepEqual(Object.keys(sheet.players[0]).sort(), [
    'ACE',
    'BLOCK',
    'KILL',
    'id',
    'name',
    'number',
    'team_id'
  ])
  assert.deepEqual(
    [sheet.players[6].KILL, sheet.last.kind, sheet.last.player_id],
    [2, 'ACE', players[6]]
  )
  assert.equal((await call('admin', 'stat_sheet($1)', match)).r.last, null) // Undo never takes back someone else's tap

  await ctx.db.exec('set role anon')
  const leaders = (await ctx.db.query('select * from public.stat_leaders($1)', [t])).rows
  await ctx.db.exec('reset role')
  const kills = leaders.filter(l => l.kind === 'KILL')
  assert.deepEqual(
    kills.map(l => l.player_name),
    ['P6', 'P0', 'P1', 'P2', 'P3']
  )
  const mvp = await ctx.as('admin', "select * from public.mvp_suggestion($1, 'Mens')", [t])
  assert.deepEqual([mvp.player_name, mvp.team_name, mvp.total], ['P6', 'Aces', 3])

  await call('keeper', 'undo_stat($1)', sheet.last.id)
  assert.equal((await call('keeper', 'stat_sheet($1)', match)).r.last.kind, 'KILL')

  await assert.rejects(ctx.as('admin', 'select * from public.player_stats'), /permission denied/)
  await assert.rejects(
    ctx.as('keeper', "select * from public.mvp_suggestion($1, 'Mens')", [t]),
    /Admins only/
  )
  for (const who of ['anon', 'member']) {
    await assert.rejects(call(who, 'stat_sheet($1)', match), /Only organizers/)
    await assert.rejects(call(who, "add_stat($1, $2, 'ACE')", match, players[0]), /Only organizers/)
    await assert.rejects(call(who, 'undo_stat($1)', sheet.last.id), /Only organizers/)
  }
})

test('rerunning every file keeps forfeits, links, money and stats', async () => {
  const count = () =>
    ctx.one(`select (select count(*) from public.player_stats) as stats, (select count(*) from public.money_entries) as money,
    (select count(history_id) from public.teams) as links, (select sum(fee_amount) from public.teams) as fees`)
  const before = await count()
  assert.ok(before.stats > 0 && before.money > 0 && before.links > 0)
  await ctx.runAll()
  assert.deepEqual(await count(), before)
  await assert.rejects(call('anon', 'award_forfeit(null, null)'), /permission denied/)
  assert.ok(await ctx.as('anon', 'select history_id from public.teams'))
})
