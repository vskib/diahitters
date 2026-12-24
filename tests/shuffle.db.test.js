import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { createDb } from './db.js'

let ctx
let game
const FILE = '11111111-2222-4333-8444-555555555555.jpg'

const register = async (changes = {}, who = 'anon') => {
  const p = { game, name: ' Ana ', method: 'GCash', ref: 'abc 1234', file: FILE, ...changes }
  const sql =
    "select public.register_shuffle_player($1, $2, '0917 123 4567', 'Setter', null, $3, $4, $5) as r"
  return (await ctx.as(who, sql, [p.game, p.name, p.method, p.ref, p.file])).r
}
const cash = { method: 'Cash', ref: null, file: null }
const load = code =>
  ctx.one('select * from public.shuffle_registrations where tracking_code = $1', [code])
const decide = (code, status) =>
  ctx.as(
    'admin',
    'update public.shuffle_registrations set payment_status = $2 where tracking_code = $1 returning *',
    [code, status]
  )
const pool = async () => (await ctx.db.query('select * from public.shuffle_players')).rows
const setGame = sql => ctx.db.query(`update public.tournaments set ${sql} where id = $1`, [game])

before(async () => {
  ctx = await createDb()
  game = (
    await ctx.one(
      "insert into public.tournaments (name, type) values ('Friday Shuffle', 'SHUFFLE') returning id"
    )
  ).id
})
beforeEach(async () => {
  await ctx.db.exec(
    'delete from public.money_entries; delete from public.shuffle_registrations; delete from public.shuffle_players; delete from public.teams'
  )
  await setGame(
    "status = 'OPEN', registration_fee = 150, registration_closes = null, date = current_date + 30"
  )
})

test('a wallet payment waits for review, and approving adds the player once', async () => {
  const code = await register()
  assert.match(code, /^SG-\d{6}$/)
  const r = await load(code)
  assert.deepEqual(
    [r.player_name, r.payment_status, r.payment_ref_no, r.fee_amount],
    ['Ana', 'PENDING', 'ABC1234', null]
  )
  assert.equal((await pool()).length, 0)

  await decide(code, 'APPROVED')
  await decide(code, 'APPROVED')
  await setGame('registration_fee = 999')
  const [player, ...more] = await pool()
  assert.equal(more.length, 0)
  assert.deepEqual([player.tournament_id, player.checked_in], [game, false])
  assert.equal(Number((await load(code)).fee_amount), 150)
})

test('cash needs no receipt, and only counts once an organizer has received it', async () => {
  const code = await register(cash)
  assert.equal((await load(code)).payment_status, 'PENDING')
  assert.equal((await pool()).length, 0)
  await setGame("date = (now() at time zone 'Asia/Manila')::date")
  await decide(code, 'APPROVED')
  assert.equal((await pool())[0].checked_in, true)
})

test('an organizer can add someone who paid cash at the venue', async () => {
  const sql = `insert into public.shuffle_registrations (tournament_id, player_name, position, payment_method, payment_status)
    values ($1, 'Ben', 'Libero', 'Cash', 'APPROVED') returning *`
  const r = await ctx.as('admin', sql, [game])
  assert.equal(Number(r.fee_amount), 150)
  assert.equal((await pool())[0].id, r.player_id)
  await setGame('date = current_date - 2')
  await ctx.as('admin', sql, [game])
  await assert.rejects(ctx.as('keeper', sql, [game]))
  await assert.rejects(ctx.as('anon', sql, [game]))
})

test('a free game needs no payment', async () => {
  await setGame('registration_fee = 0')
  const r = await load(await register({ method: null, ref: null, file: null }))
  assert.deepEqual([r.payment_status, r.payment_method], ['APPROVED', null])
  assert.equal((await pool()).length, 1)
})

test('incomplete, closed and wrong registrations are refused', async () => {
  await assert.rejects(register({ name: ' ' }), /complete every required field/)
  await assert.rejects(register({ file: null }), /screenshot/)
  await assert.rejects(register({ method: null }), /payment method/)
  await assert.rejects(register({ game: ctx.tournament }), /closed/)
  await setGame('registration_closes = current_date - 2')
  await assert.rejects(register(), /closed/)
  await setGame('registration_closes = null, date = current_date - 2')
  await assert.rejects(register(), /closed/)
  await setGame("date = current_date + 30, status = 'CLOSED'")
  await assert.rejects(register(), /closed/)
})

test('a receipt counts once, but a rejected player can register with it again', async () => {
  const code = await register()
  await assert.rejects(register(), { code: '23505' })
  await decide(code, 'REJECTED')
  assert.notEqual(await register(), code)

  await ctx.db.query(
    `insert into public.teams (tournament_id, tracking_code, team_name, division, captain_name, contact_number, payment_method, payment_ref_no)
     values ($1, 'DH-1', 'T', 'Mens', 'C', '1', 'GCash', 'TEAM1')`,
    [ctx.tournament]
  )
  await assert.rejects(register({ ref: 'team1' }), { code: '23505' })
})

test('taking back an approval removes the player, unless they played or were refunded', async () => {
  const code = await register()
  await decide(code, 'APPROVED')
  await decide(code, 'REJECTED')
  assert.equal((await pool()).length, 0)
  const r = await load(code)
  assert.deepEqual([r.player_id, r.fee_amount], [null, null])

  await decide(code, 'APPROVED')
  await ctx.db.exec('update public.shuffle_players set games_played = 1')
  await assert.rejects(decide(code, 'REJECTED'), /already played/)
  await ctx.db.exec('update public.shuffle_players set games_played = 0')
  await ctx.as(
    'admin',
    "insert into public.money_entries (tournament_id, kind, amount, note, shuffle_id) values ($1, 'REFUND', 50, 'Hurt', $2)",
    [game, r.id]
  )
  await assert.rejects(decide(code, 'REJECTED'), /refund/)
})

test('removing a player from the pool keeps their payment on record', async () => {
  const code = await register()
  await decide(code, 'APPROVED')
  await ctx.as('admin', 'delete from public.shuffle_players')
  const r = await load(code)
  assert.deepEqual([r.payment_status, r.player_id], ['APPROVED', null])
})

test('a code leads to its player only while the payment is approved', async () => {
  const code = await register()
  const find = async () =>
    (await ctx.as('anon', 'select public.shuffle_player($1) as r', [code.toLowerCase()])).r
  assert.equal(await find(), null)
  await decide(code, 'APPROVED')
  assert.equal(await find(), (await pool())[0].id)
  await decide(code, 'REJECTED')
  assert.equal(await find(), null)
})

test('visitors cannot skip payment or read private details', async () => {
  const code = await register()
  const join =
    "insert into public.shuffle_players (player_name, position) values ('Sneak', 'Setter')"
  for (const who of ['anon', 'member', 'keeper']) await assert.rejects(ctx.as(who, join))
  await assert.rejects(ctx.as('anon', 'select * from public.shuffle_registrations'))
  for (const who of ['member', 'keeper'])
    assert.equal(await ctx.as(who, 'select * from public.shuffle_registrations'), undefined)

  const status = await ctx.as('anon', 'select * from public.shuffle_status($1)', [
    ` ${code.toLowerCase()} `
  ])
  assert.deepEqual([status.player_name, status.payment_status], ['Ana', 'PENDING'])
  assert.doesNotMatch(JSON.stringify(status), /0917|ABC1234|1111/)
})

test('running every file again keeps registrations and players', async () => {
  const code = await register()
  await decide(code, 'APPROVED')
  await ctx.runAll()
  assert.equal((await load(code)).payment_status, 'APPROVED')
  assert.equal((await pool())[0].tournament_id, game)
  await assert.rejects(
    ctx.as('anon', "insert into public.shuffle_players (player_name) values ('Sneak')")
  )
})
