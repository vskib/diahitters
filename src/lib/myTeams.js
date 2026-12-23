import { useState } from 'react'

const KEY = 'dh-my-teams'

function read () {
  try {
    const codes = JSON.parse(localStorage.getItem(KEY))
    return Array.isArray(codes) ? codes.filter(c => typeof c === 'string') : []
  } catch { return [] }
}

function write (codes) {
  // Private windows can refuse storage. The page then works until it is closed.
  try { localStorage.setItem(KEY, JSON.stringify(codes)) } catch {}
  return codes
}

/** Puts a tracking code first on this device's list of teams. */
export const rememberTeam = code => write([code, ...read().filter(c => c !== code)])

/** Tracking codes saved on this device, the one in use first. */
export function useMyTeams () {
  const [codes, setCodes] = useState(read)
  return {
    codes,
    use: code => setCodes(list => write([code, ...list.filter(c => c !== code)])),
    forget: code => setCodes(list => write(list.filter(c => c !== code)))
  }
}
