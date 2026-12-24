import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import handler from '../api/preview.js'

const id = '11111111-2222-4333-8444-555555555555'
const event = {
  id,
  name: 'Open "2027" <b>',
  date: '2027-02-20',
  start_time: '08:00:00',
  venue: 'City Gym',
  divisions: ['Mens', 'Mixed'],
  registration_closes: '2999-01-01',
  status: 'OPEN'
}
let requests
beforeEach(() => {
  requests = []
  process.env.VITE_SUPABASE_URL = 'https://db.example'
  process.env.VITE_SUPABASE_ANON_KEY = 'key'
  globalThis.fetch = async url => {
    requests.push(url)
    return { ok: true, json: async () => [event] }
  }
})
async function preview(query) {
  let html
  const res = {
    setHeader() {},
    status() {
      return this
    },
    send(body) {
      html = body
    }
  }
  await handler({ query, headers: { host: 'dh.example' } }, res)
  return html
}

test('an event link shows the event, with its text escaped', async () => {
  const html = await preview({ path: 'register', tournament: id })
  assert.match(html, /og:title" content="Open &#34;2027&#34; &#60;b&#62;"/)
  assert.match(
    html,
    /February 20, 2027 · 8:00 AM · City Gym · Men&#39;s, Mixed · Registration is open/
  )
  assert.match(html, new RegExp(`og:url" content="https://dh.example/register\\?tournament=${id}"`))
  assert.match(html, /og:image" content="https:\/\/dh.example\/images\/share.png"/)
})

test('other links, bad ids and a database that is down get the general preview', async () => {
  assert.match(await preview({}), /Diamond Hitters \| Volleyball/)
  assert.match(await preview({ tournament: 'x&select=secret' }), /Diamond Hitters \| Volleyball/)
  assert.equal(requests.length, 0)
  globalThis.fetch = async () => {
    throw new Error('down')
  }
  assert.match(await preview({ tournament: id }), /Diamond Hitters \| Volleyball/)
})

test('a shuffle game link shows its type instead of divisions', async () => {
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => [{ ...event, type: 'SHUFFLE' }]
  })
  const html = await preview({ path: 'register', tournament: id })
  assert.match(html, /City Gym · Shuffle Game · Registration is open/)
  assert.doesNotMatch(html, /Mixed/)
})
