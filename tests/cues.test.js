import test from 'node:test'
import assert from 'node:assert/strict'
import { OPENING, RALLY, passed } from '../src/about/cues.js'

test('scrolling down plays each touch once, as it is reached', () => {
  const heard = []
  let last = null
  for (let q = 0; q <= 100; q++) {
    heard.push(...passed(RALLY, last, q / 100))
    last = q / 100
  }
  assert.deepEqual(heard, ['pass', 'set', 'spike'])
})

test('scrolling up, staying still, jumping and the first frame are silent', () => {
  assert.deepEqual(passed(RALLY, 0.5, 0.4), [])
  assert.deepEqual(passed(RALLY, 0.42, 0.42), [])
  assert.deepEqual(passed(RALLY, 0, 1), [])
  assert.deepEqual(passed(RALLY, null, 0.42), [])
})

test('a slow frame in the opening still plays the smash and the title', () => {
  assert.deepEqual(passed(OPENING, 1.45, 1.68), ['smash', 'title'])
  assert.deepEqual(passed(OPENING, 0.5, 60), [])
})
