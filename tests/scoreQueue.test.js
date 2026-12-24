import test from 'node:test'
import assert from 'node:assert/strict'
import { createScoreQueue } from '../src/lib/scoreQueue.js'

const memory = (start = {}) => ({
  data: start,
  getItem(k) {
    return this.data[k] ?? null
  },
  setItem(k, v) {
    this.data[k] = v
  }
})
const point = (id, match = 'm') => ({ id, match, slot: 'A', delta: 1, set: 0, score: [1, 0] })
const settle = () => new Promise(resolve => setTimeout(resolve, 5))
/** `answers` are used in turn, then every point is saved. Timers wait for tick(). */
function setup(answers = [], storage = memory()) {
  const sent = []
  let later = null
  const queue = createScoreQueue({
    storage,
    send: async p => {
      sent.push(p.id)
      const answer = answers.shift() ?? {}
      if (answer instanceof Error) throw answer
      return answer
    },
    setTimer: run => (later = run),
    stopTimer: () => (later = null)
  })
  const tick = async () => {
    later?.()
    await settle()
  }
  return { queue, sent, storage, tick, left: () => queue.getState().points.map(p => p.id) }
}

test('points are sent one at a time, in order', async () => {
  const { queue, sent, left } = setup()
  for (const id of ['1', '2', '3']) queue.add(point(id))
  assert.deepEqual(sent, ['1'])
  await settle()
  assert.deepEqual([sent, left()], [['1', '2', '3'], []])
})

test('with no signal, points wait and the same one is sent again', async () => {
  const { queue, sent, left, tick } = setup([{ retry: true }, new Error('gone')])
  queue.add(point('1'))
  await settle()
  assert.equal(queue.getState().waiting, true)
  await tick()
  assert.deepEqual([sent, left()], [['1', '1'], ['1']])
  await tick()
  assert.deepEqual([sent, left()], [['1', '1', '1'], []])
  assert.equal(queue.getState().waiting, false)
})

test('unsent points survive a page reload', async () => {
  const first = setup([{ retry: true }])
  first.queue.add(point('1'))
  await settle()
  const second = setup([], first.storage)
  assert.deepEqual(second.left(), ['1'])
  await second.queue.flush()
  assert.deepEqual([second.sent, second.left()], [['1'], []])
})

test('a refused point stops its own match, keeps its points, and lets other matches go on', async () => {
  const { queue, sent, left } = setup([{ error: 'That set has already ended.' }])
  queue.add(point('1'))
  queue.add(point('2'))
  queue.add(point('3', 'other'))
  await settle()
  assert.deepEqual(
    [sent, left()],
    [
      ['1', '3'],
      ['1', '2']
    ]
  )
  assert.equal(queue.getState().problems.m.message, 'That set has already ended.')
  await queue.retry('m')
  assert.deepEqual([left(), queue.getState().problems], [[], {}])
})

test('discarding removes the points of that match only', async () => {
  const { queue, left } = setup([{ error: 'no' }, { retry: true }])
  queue.add(point('1'))
  queue.add(point('2', 'other'))
  await settle()
  queue.discard('m')
  assert.deepEqual([left(), queue.getState().problems], [['2'], {}])
})

test('a full or blocked storage still scores, and damaged data is ignored', async () => {
  const blocked = { getItem: () => null, setItem: () => assert.fail('full') }
  const { queue, sent, left } = setup([], blocked)
  queue.add(point('1'))
  queue.add(point('2'))
  await settle()
  assert.deepEqual([sent, left()], [['1', '2'], []])
  assert.deepEqual(setup([], memory({ 'dh-unsent-points': '{oops' })).left(), [])
})
