import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { createDb } from './db.js'

let ctx
const ROSTER = JSON.stringify(
  Array.from({ length: 6 }, (_, i) => ({ player_name: `P${i}`, position: 'Setter' }))
)
const register = async (name, method = 'Cash') =>
  (
    await ctx.as(
      'anon',
      "select public.register_team($1, 'Mens', $2, 'Cap', '0917 123 4567', $3, null, null, $4) as r",
      [ctx.tournament, name, method, ROSTER]
    )
  ).r
const load = code => ctx.one('select * from public.teams where tracking_code = $1', [code])
const setStatus = (code, status) =>
  ctx.as('admin', 'update public.teams set payment_status = $2 where tracking_code = $1', [
    code,
    status
  ])
const resubmit = async (code, method) =>
  (
    await ctx.as('anon', "select public.resubmit_payment($1, '09171234567', $2, null, null) as r", [
      code,
      method
    ])
  ).r
const due = async code => (await ctx.as('anon', 'select public.cash_due($1) as r', [code])).r

before(async () => {
  ctx = await createDb()
  await ctx.db.query('update public.tournaments set registration_fee = 1500')
})
beforeEach(() => ctx.db.query('delete from public.teams'))

test('cash needs no receipt, holds the spot, and counts once received', async () => {
  const code = await register('A')
  await register('B')
  const t = await load(code)
  assert.deepEqual(
    [t.payment_method, t.payment_status, t.payment_ref_no, t.screenshot_url],
    ['Cash', 'PENDING', null, null]
  )
  assert.equal(Number(await due(code)), 1500)
  await assert.rejects(register('C'), /already full/)

  await setStatus(code, 'APPROVED')
  assert.equal(Number((await load(code)).fee_amount), 1500)
  assert.equal(await due(code), null)
})

test('a wallet payment still needs its receipt', async () => {
  await assert.rejects(register('A', 'GCash'), /complete every required field/)
  await assert.rejects(register('A', null), /complete every required field/)
})

test('a rejected wallet payment can be changed to cash', async () => {
  await ctx.db.query(
    `insert into public.teams (tournament_id, tracking_code, team_name, division, captain_name, contact_number,
       payment_method, payment_ref_no, screenshot_url, payment_status)
     values ($1, 'DH-1', 'T', 'Mens', 'C', '0917 123 4567', 'GCash', 'OLD1', 'x.jpg', 'REJECTED')`,
    [ctx.tournament]
  )
  await assert.rejects(resubmit('DH-1', 'Maya'), /reference number/)
  assert.equal(await resubmit('DH-1', 'Cash'), 'OK')
  const t = await load('DH-1')
  assert.deepEqual(
    [t.payment_method, t.payment_status, t.payment_ref_no, t.screenshot_url],
    ['Cash', 'PENDING', null, null]
  )
})

test('every file can be run again when there are cash teams', async () => {
  const code = await register('A')
  await ctx.runAll()
  assert.equal((await load(code)).payment_method, 'Cash')
  await register('B')
})
