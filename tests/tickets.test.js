import test from 'node:test'
import assert from 'node:assert/strict'
import jsqr from 'jsqr'
import qrcode from 'qrcode-generator'
import { calendarFile, dayEvent, googleUrl, matchEvent } from '../src/utils/calendar.js'
import { ticketCode } from '../src/utils/scan.js'

test('a ticket is read by its link or its bare code, and nothing else is', () => {
  assert.equal(ticketCode('https://example.com/status?code=DH-1234'), 'DH-1234')
  assert.equal(ticketCode('http://192.168.1.5:5173/status?code=sg-123456'), 'SG-123456')
  assert.equal(ticketCode(' dh-1234 '), 'DH-1234')
  for (const other of ['', null, 'https://example.com', 'https://x.co/?code=1', 'WIFI:S:gym;;'])
    assert.equal(ticketCode(other), '')
})

test('the scanner reads the QR code that tickets are made with', () => {
  const qr = qrcode(0, 'M')
  qr.addData('https://example.com/status?code=SG-654321')
  qr.make()
  const cell = 5
  const size = (qr.getModuleCount() + 8) * cell
  const pixels = new Uint8ClampedArray(size * size * 4).fill(255)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const [row, col] = [Math.floor(y / cell) - 4, Math.floor(x / cell) - 4]
      const inside = Math.min(row, col) >= 0 && Math.max(row, col) < qr.getModuleCount()
      if (inside && qr.isDark(row, col)) pixels.fill(0, (y * size + x) * 4, (y * size + x) * 4 + 3)
    }
  assert.equal(ticketCode((jsqr.default || jsqr)(pixels, size, size).data), 'SG-654321')
})

const match = {
  id: 'm1',
  division: 'MENS',
  round_name: 'Final',
  scheduled_at: '2026-12-26T01:00:00+00:00',
  duration_minutes: 90,
  court_number: 2
}
const cup = { id: 't1', name: 'Cup', venue: 'Gym, Naga; Hall 1', date: '2026-12-26' }

test('a match becomes a calendar event with its court, length and venue', () => {
  const e = matchEvent(match, { team: 'Aces', opponent: 'Diggers', tournament: cup })
  const file = calendarFile([e], Date.UTC(2026, 11, 24))
  assert.match(file, /DTSTART:20261226T010000Z\r\nDTEND:20261226T023000Z\r\n/)
  assert.match(file, /UID:m1@diamond-hitters\r\n/)
  assert.match(file, /SUMMARY:Aces vs Diggers\r\n/)
  assert.match(file, /LOCATION:Gym\\, Naga\\; Hall 1\r\n/)
  assert.match(file.replaceAll('\r\n ', ''), /Court 2\\nCup/)
  const url = new URL(googleUrl(e))
  assert.equal(url.searchParams.get('dates'), '20261226T010000Z/20261226T023000Z')
})

test('a tournament uses its start time in Manila, or whole days', () => {
  const file = t => calendarFile([dayEvent(t)], 0)
  assert.match(file({ ...cup, start_time: '18:00:00' }), /DTSTART:20261226T100000Z/)
  assert.match(file(cup), /DTSTART;VALUE=DATE:20261226\r\nDTEND;VALUE=DATE:20261227/)
  const long = { ...cup, start_time: '08:00:00', end_date: '2026-12-31' }
  assert.match(file(long), /DTSTART;VALUE=DATE:20261226\r\nDTEND;VALUE=DATE:20270101/)
})

test('long lines are folded at 75 bytes without breaking letters', () => {
  const name = 'Ñandú 🏐 '.repeat(20).trim()
  const file = calendarFile([dayEvent({ ...cup, name })], 0)
  for (const line of file.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75)
  assert.ok(file.replaceAll('\r\n ', '').includes(`SUMMARY:${name}\r\n`))
})
