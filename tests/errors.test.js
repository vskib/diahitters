import test from 'node:test'
import assert from 'node:assert/strict'
import { plainError } from '../src/lib/errors.js'

test.before(() => {
  console.error = () => {}
})

test('no error gives no message', () => {
  assert.equal(plainError(null), '')
})

test('messages from our own SQL are kept', () => {
  assert.equal(
    plainError({ code: 'P0001', message: 'This division is already full.' }),
    'This division is already full.'
  )
})

test('a lost connection is explained in every browser', () => {
  for (const message of [
    'TypeError: Failed to fetch',
    'TypeError: Load failed',
    'TypeError: NetworkError when attempting to fetch resource.'
  ]) {
    assert.match(plainError({ code: '', message }), /Check your internet connection/)
  }
})

test('sign-in problems say what to do', () => {
  assert.match(
    plainError({ code: 'invalid_credentials', message: 'Invalid login credentials' }),
    /Wrong email or password/
  )
  assert.match(plainError({ status: 429, message: 'Rate limited' }), /Too many tries/)
  assert.match(plainError({ code: 'PGRST303', message: 'JWT expired' }), /Sign in again/)
})

test('technical details are never shown', () => {
  for (const error of [
    { code: '23514', message: 'new row for relation "teams" violates check constraint' },
    { code: '', message: '<html><body>502 Bad Gateway</body></html>' },
    {}
  ])
    assert.match(plainError(error), /^Something went wrong on our side/)
})
