import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { createDb } from './db.js'

let ctx
before(async () => {
  ctx = await createDb()
})

async function matches(...list) {
  await ctx.db.query('delete from public.matches')
  const ids = []
  for (const [division, court, at, { status = 'SCHEDULED', next = null, score = 0 } = {}] of list) {
    const row = await ctx.one(
      `insert into public.matches (tournament_id, division, round_name, court_number, scheduled_at, status, next_match_id, score_a)
      values ($1, $2, 'Semifinal', $3, $4, $5, $6, $7) returning id`,
      [ctx.tournament, division, court, `2027-02-${at}:00+08:00`, status, next, score]
    )
    ids.push(row.id)
  }
  return ids
}
const move = (id, court, at, who = 'admin') =>
  ctx.as(who, 'select public.move_match($1, $2, $3)', [id, court, `2027-02-${at}:00+08:00`])
const delay = (day, minutes, who = 'admin') =>
  ctx.as(who, 'select public.delay_matches($1, $2, $3) as moved', [
    ctx.tournament,
    `2027-02-${day}`,
    minutes
  ])
const timeOf = async id =>
  (
    await ctx.one(
      "select to_char(scheduled_at at time zone 'Asia/Manila', 'DD HH24:MI') as t from public.matches where id = $1",
      [id]
    )
  ).t

test('moving a match keeps its score', async () => {
  const [id] = await matches(['Mens', 1, '20T08:00', { status: 'LIVE', score: 12 }])
  await move(id, 3, '20T09:15')
  const m = await ctx.one('select court_number, score_a from public.matches where id = $1', [id])
  assert.deepEqual([m.court_number, m.score_a, await timeOf(id)], [3, 12, '20 09:15'])
})

test('a taken court is refused, across divisions', async () => {
  const [, id] = await matches(['Mens', 1, '20T08:00'], ['Womens', 2, '20T08:00'])
  await assert.rejects(
    move(id, 1, '20T09:00'),
    /Court 1 is taken by the Men's Semifinal at Feb 20, 8:00 AM/
  )
  assert.equal(await timeOf(id), '20 08:00')
  await move(id, 1, '20T09:30')
})

test('a finished match does not hold its court', async () => {
  const [, id] = await matches(
    ['Mens', 1, '20T08:00', { status: 'FINISHED' }],
    ['Womens', 2, '20T08:00']
  )
  await move(id, 1, '20T08:00')
})

test('a match cannot start before the one that leads to it is over', async () => {
  const [next] = await matches(['Mens', 1, '20T12:00'])
  await ctx.db.query(
    `insert into public.matches (tournament_id, division, round_name, court_number, scheduled_at, next_match_id)
    values ($1, 'Mens', 'Quarterfinal', 2, '2027-02-20T08:00:00+08:00', $2)`,
    [ctx.tournament, next]
  )
  await assert.rejects(move(next, 1, '20T09:00'), /can't start before the Quarterfinal/)
})

test('only admins can change the schedule', async () => {
  const [id] = await matches(['Mens', 1, '20T08:00'])
  for (const who of ['anon', 'member']) {
    await assert.rejects(move(id, 2, '20T08:00', who), /Admins only/)
    await assert.rejects(delay('20', 30, who), /Admins only/)
  }
})

test('running late moves only that day, and only matches that have not started', async () => {
  const [live, next, tomorrow] = await matches(
    ['Mens', 1, '20T08:00', { status: 'LIVE' }],
    ['Womens', 1, '20T09:30'],
    ['Mens', 1, '21T08:00']
  )
  assert.equal((await delay('20', 30)).moved, 1)
  assert.deepEqual(await Promise.all([live, next, tomorrow].map(timeOf)), [
    '20 08:00',
    '20 10:00',
    '21 08:00'
  ])
})

test('a tournament that already has clashes can still run late and be repaired', async () => {
  const [, a, , d] = await matches(
    ['Mens', 1, '20T08:00'],
    ['Womens', 1, '20T08:00'],
    ['Mens', 2, '20T08:00'],
    ['Womens', 2, '20T08:00']
  )
  assert.equal((await delay('20', 15)).moved, 4)
  await move(a, 3, '20T08:00')
  await move(d, 4, '20T08:00')
})

test('running late works while a live match is part of an old clash', async () => {
  const [, next] = await matches(
    ['Mens', 1, '20T08:00', { status: 'LIVE' }],
    ['Womens', 1, '20T08:00']
  )
  assert.equal((await delay('20', 15)).moved, 1)
  assert.equal(await timeOf(next), '20 08:15')
})

test('matches made before the update get the length they were scheduled with', async () => {
  const ids = await matches(
    ['Mens', 1, '20T08:00'],
    ['Mens', 2, '20T08:00'],
    ['Mens', 1, '20T08:45'],
    ['Mens', 1, '20T09:30'],
    ['Womens', 3, '20T08:00'],
    ['Mixed', 4, '20T08:00'],
    ['Mixed', 4, '21T08:00']
  )
  const lengths = async () =>
    (await ctx.db.query('select id, duration_minutes as m from public.matches')).rows
      .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
      .map(r => r.m)
  await ctx.db.query('alter table public.matches drop column duration_minutes')
  await ctx.rerun('10_schedule.sql')
  assert.deepEqual(await lengths(), [45, 45, 45, 45, 90, 90, 90])
  await ctx.db.query('update public.matches set duration_minutes = 60 where id = $1', [ids[0]])
  await ctx.rerun('10_schedule.sql')
  assert.equal((await lengths())[0], 60)
})

test('a new bracket that needs a taken court is refused and changes nothing', async () => {
  const [mens, womens] = await matches(['Mens', 1, '20T08:00'], ['Womens', 2, '20T08:00'])
  const save = court =>
    ctx.as('admin', 'select public.replace_matches($1, $2, $3)', [
      ctx.tournament,
      'Womens',
      JSON.stringify([
        {
          id: '00000000-0000-4000-8000-0000000000aa',
          round_name: 'Final',
          round_order: 1,
          slot_index: 0,
          court_number: court,
          scheduled_at: '2027-02-20T08:30:00+08:00',
          duration_minutes: 45
        }
      ])
    ])
  await assert.rejects(save(1), /Court 1 is taken/)
  assert.ok((await timeOf(womens)) && (await timeOf(mens)))
  await save(2)
  assert.equal(
    (await ctx.one("select duration_minutes as m from public.matches where division = 'Womens'")).m,
    45
  )
})

test('the update can be run again', () => ctx.rerun('10_schedule.sql'))
