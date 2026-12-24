import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { createDb } from './db.js'

let ctx
let team
const FILE = '11111111-2222-4333-8444-555555555555.jpg'
const PHONE = '0917 123 4567'

const addTeam = (code, ref, status, contact = PHONE) =>
  ctx.one(
    `insert into public.teams
  (tournament_id, tracking_code, team_name, division, captain_name, contact_number, payment_method, payment_ref_no, payment_status, rejection_reason)
  values ($1, $2, $2, 'Mens', 'Cap', $3, 'GCash', $4, $5, 'Blurry') returning *`,
    [ctx.tournament, code, contact, ref, status]
  )
const fix = async ({ code = 'DH-1000', phone = PHONE, ref = 'new 9999', file = FILE } = {}) =>
  (
    await ctx.as('anon', 'select public.resubmit_payment($1, $2, $3, $4, $5) as r', [
      code,
      phone,
      'Maya',
      ref,
      file
    ])
  ).r
const load = () => ctx.one('select * from public.teams where id = $1', [team.id])

before(async () => {
  ctx = await createDb()
})
beforeEach(async () => {
  await ctx.db.query('delete from public.teams')
  await ctx.db.query(
    "update public.tournaments set status = 'OPEN', date = current_date + 30, registration_closes = null"
  )
  team = await addTeam('DH-1000', 'OLD1234', 'REJECTED')
  await ctx.db.query(
    "insert into public.team_players (team_id, player_name) select $1, 'P' || n from generate_series(1, 6) n",
    [team.id]
  )
})

test('a fixed payment goes back to review with the same code and roster', async () => {
  assert.equal(await fix({ code: ' dh-1000 ' }), 'OK')
  const t = await load()
  assert.deepEqual(
    [
      t.tracking_code,
      t.payment_status,
      t.payment_method,
      t.payment_ref_no,
      t.screenshot_url,
      t.rejection_reason
    ],
    ['DH-1000', 'PENDING', 'Maya', 'NEW9999', FILE, 'Blurry']
  )
  assert.equal(
    (
      await ctx.one('select count(*)::int as n from public.team_players where team_id = $1', [
        team.id
      ])
    ).n,
    6
  )
})

test("the team can reuse its own reference, but not another team's", async () => {
  await addTeam('DH-2000', 'TAKEN1', 'APPROVED')
  await assert.rejects(fix({ ref: 'taken1' }), { code: '23505' })
  assert.equal(await fix({ ref: 'OLD1234' }), 'OK')
})

test('the phone number matches however it was typed', async () => {
  assert.equal(await fix({ phone: '+63 (917) 123-4567' }), 'OK')
})

test('a blank number never matches, even when the saved one has no digits', async () => {
  await ctx.db.query("update public.teams set contact_number = 'ask me' where id = $1", [team.id])
  for (const phone of ['', 'ask me', null]) assert.equal(await fix({ phone }), 'WRONG_DETAILS')
  assert.equal((await load()).payment_status, 'REJECTED')
})

test('five wrong numbers block even the right one for an hour', async () => {
  for (let i = 0; i < 5; i++) assert.equal(await fix({ phone: `0900000000${i}` }), 'WRONG_DETAILS')
  assert.equal(await fix(), 'TOO_MANY')
  await ctx.db.query(
    "update public.payment_fix_attempts set tried_at = now() - interval '61 minutes'"
  )
  assert.equal(await fix(), 'OK')
})

test('refused once the division is full or the tournament has started', async () => {
  await addTeam('DH-2000', 'REF2', 'APPROVED')
  await addTeam('DH-3000', 'REF3', 'PENDING')
  await assert.rejects(fix(), /filled up/)
  assert.match(
    (await ctx.as('anon', "select * from public.payment_fix_info('DH-1000')")).problem,
    /filled up/
  )
  await ctx.db.query("delete from public.teams where tracking_code = 'DH-3000'")
  await ctx.db.query("update public.tournaments set status = 'ONGOING'")
  await assert.rejects(fix(), /already started/)
  assert.equal((await load()).payment_status, 'REJECTED')
})

test('still allowed after registration closes', async () => {
  await ctx.db.query(
    "update public.tournaments set status = 'CLOSED', registration_closes = current_date - 5"
  )
  assert.equal(
    (await ctx.as('anon', "select * from public.payment_fix_info('DH-1000')")).problem,
    null
  )
  assert.equal(await fix(), 'OK')
})

test('teams that were not rejected cannot be changed or looked up', async () => {
  for (const status of ['PENDING', 'APPROVED']) {
    await ctx.db.query('update public.teams set payment_status = $1 where id = $2', [
      status,
      team.id
    ])
    await assert.rejects(fix(), /no payment to send/)
    assert.equal(
      await ctx.as('anon', "select * from public.payment_fix_info('DH-1000')"),
      undefined
    )
  }
  assert.equal(await fix({ code: 'DH-0000' }), 'WRONG_DETAILS')
})

test('a missing screenshot or a made-up path is refused', async () => {
  for (const file of ['', null, '../other.jpg']) await assert.rejects(fix({ file }), /screenshot/)
})

test('nobody can read the attempts from the site', async () => {
  for (const who of ['anon', 'admin']) {
    await assert.rejects(
      ctx.as(who, 'select * from public.payment_fix_attempts'),
      /permission denied/
    )
  }
})

test('the update can be run again', () => ctx.rerun('11_payment_fix.sql'))
