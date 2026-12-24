import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { createDb } from './db.js'

let ctx
const FILE = '11111111-2222-4333-8444-555555555555.jpg'
const ROSTER = JSON.stringify(
  Array.from({ length: 6 }, (_, i) => ({
    player_name: `P${i}`,
    jersey_number: i,
    position: 'Setter'
  }))
)
let ref = 0
const register = async (name, division = 'Mens') =>
  (
    await ctx.as('anon', 'select public.register_team($1, $2, $3, $4, $5, $6, $7, $8, $9) as r', [
      ctx.tournament,
      division,
      name,
      'Cap',
      '0917 123 4567',
      'GCash',
      `REF${++ref}`,
      FILE,
      ROSTER
    ])
  ).r
const wait = async name =>
  (
    await ctx.as('anon', 'select public.join_waitlist($1, $2, $3, $4, $5, $6) as r', [
      ctx.tournament,
      'Mens',
      name,
      'Cap',
      '0917 123 4567',
      ROSTER
    ])
  ).r
const spots = () =>
  ctx.as('anon', "select * from public.division_spots($1) where division = 'Mens'", [
    ctx.tournament
  ])
const team = code => ctx.one('select * from public.teams where tracking_code = $1', [code])
const mine = async code => (await ctx.as('anon', 'select public.my_team($1) as r', [code])).r
const offer = async (code, hours = 24, who = 'admin') =>
  ctx.as(who, 'select public.offer_spot($1, $2)', [(await team(code)).id, hours])
const pay = async code =>
  (
    await ctx.as('anon', 'select public.resubmit_payment($1, $2, $3, $4, $5) as r', [
      code,
      '09171234567',
      'Maya',
      `PAY${++ref}`,
      FILE
    ])
  ).r
const setStatus = (code, status) =>
  ctx.db.query('update public.teams set payment_status = $2 where tracking_code = $1', [
    code,
    status
  ])

before(async () => {
  ctx = await createDb()
})
beforeEach(async () => {
  await ctx.db.query('delete from public.teams')
  await ctx.db.query("update public.tournaments set status = 'OPEN', date = current_date + 30")
})

test('teams cannot register or wait after the event when no deadline is set', async () => {
  await ctx.db.query('update public.tournaments set date = current_date - 2')
  await assert.rejects(register('Late'), /closed/)
  await assert.rejects(wait('Late'), /free spot|closed/)
})

test('a full division takes no more teams, only a waitlist without payment', async () => {
  await assert.rejects(wait('Early'), /free spot/)
  await register('One')
  await register('Two')
  assert.deepEqual(await spots(), {
    division: 'Mens',
    spots_left: 0,
    waiting: 0,
    can_register: false
  })
  await assert.rejects(register('Three'), /already full/)
  await register('Other', 'Womens')
  const code = await wait('Three')
  const t = await team(code)
  assert.deepEqual(
    [t.payment_status, t.payment_method, t.payment_ref_no, t.screenshot_url],
    ['WAITLISTED', null, null, null]
  )
  assert.equal((await mine(await wait('Four'))).waitlist_position, 2)
})

test('a freed spot is kept for the waitlist, then offered, paid and reviewed', async () => {
  const one = await register('One')
  await register('Two')
  const three = await wait('Three')
  await assert.rejects(offer(three), /no free spot/)
  await setStatus(one, 'REJECTED')
  await assert.rejects(register('Sneaky'), /already full/)
  await offer(three)
  assert.equal((await spots()).spots_left, 0)
  assert.ok((await mine(three)).offer_expires_at)
  assert.deepEqual(await ctx.as('anon', 'select * from public.payment_fix_info($1)', [three]), {
    fee: '0.00',
    problem: null
  })
  assert.equal(await pay(three), 'OK')
  assert.deepEqual(
    [(await team(three)).payment_status, (await team(three)).offer_expires_at],
    ['PENDING', null]
  )
  await assert.rejects(pay(one), /filled up/)
})

test('an offer that runs out frees the spot and can be offered again', async () => {
  await register('One')
  const two = await register('Two')
  const three = await wait('Three')
  await setStatus(two, 'REJECTED')
  await offer(three)
  await ctx.db.query(
    "update public.teams set offer_expires_at = now() - interval '1 minute' where tracking_code = $1",
    [three]
  )
  assert.equal((await spots()).spots_left, 1)
  await assert.rejects(pay(three), /run out/)
  await offer(three, 2)
  assert.equal(await pay(three), 'OK')
})

test('a waiting team cannot pay without an offer', async () => {
  await register('One')
  await register('Two')
  await assert.rejects(pay(await wait('Three')), /no payment to send/)
})

test('only admins can offer spots, and the shared function is closed to the site', async () => {
  await register('One')
  await register('Two')
  const three = await wait('Three')
  for (const who of ['anon', 'member']) await assert.rejects(offer(three, 24, who), /Admins only/)
  await assert.rejects(
    ctx.as(
      'anon',
      "select public.create_team(false, $1, 'Mens', 'X', 'X', '1', 'GCash', 'REFX', 'x', '[]')",
      [ctx.tournament]
    ),
    /permission denied/
  )
})

test('my_team shows no phone number, captain or payment details', async () => {
  const code = await register('One')
  const t = await mine(code.toLowerCase())
  assert.deepEqual(Object.keys(t).sort(), [
    'arrived',
    'code',
    'division',
    'offer_expires_at',
    'payment_status',
    'player_count',
    'rejection_reason',
    'team_id',
    'team_name',
    'tournament_id',
    'waitlist_position'
  ])
  assert.deepEqual([t.player_count, t.arrived], [6, false])
  assert.equal(await mine('DH-0'), null)
})

test('the schema and every update can be run again without losing anything', async () => {
  const code = await register('One')
  await register('Two')
  const waiting = await wait('Three')
  await ctx.runAll()
  assert.equal((await team(code)).payment_status, 'PENDING')
  assert.equal((await team(waiting)).payment_status, 'WAITLISTED')
  await assert.rejects(
    ctx.as('anon', 'select public.payment_fix_problem($1)', [(await team(code)).id]),
    /permission denied/
  )
})
