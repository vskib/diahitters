import { useSyncExternalStore } from 'react'
import { plainError } from './errors.js'
import { createScoreQueue } from './scoreQueue.js'
import { isMissingFunction, supabase } from './supabaseClient.js'

const SIGNED_OUT = ['PGRST301', 'PGRST303', '42501']
const PATIENCE = 10000 // weak Wi-Fi can leave a request hanging for minutes

async function call(name, args) {
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), PATIENCE)
  const { error, status } = await supabase.rpc(name, args).abortSignal(stop.signal)
  clearTimeout(timer)
  return {
    error,
    noAnswer: Boolean(error) && (!status || [408, 429].includes(status) || status >= 500)
  }
}

async function send({ id, match, slot, delta, set }) {
  const point = { p_match: match, p_slot: slot, p_delta: delta }
  const { error, noAnswer } = await call('save_point', { ...point, p_id: id, p_set: set })
  if (!error) return {}
  if (isMissingFunction(error)) {
    // Until 24_offline_scoring.sql has been run. Trying again by itself could count the point twice.
    const old = await call('bump_score', point)
    if (old.noAnswer)
      return { error: 'The connection dropped. Check the score before you try again.' }
    return old.error ? { error: plainError(old.error) } : {}
  }
  // A sign-in that ran out while offline is renewed by itself once the signal is back.
  if (noAnswer || SIGNED_OUT.includes(error.code)) return { retry: true }
  return { error: plainError(error) }
}

export const scoreQueue = createScoreQueue({ storage: window.localStorage, send })

window.addEventListener('online', () => scoreQueue.flush())
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') scoreQueue.flush()
})

export const useScoreQueue = () => useSyncExternalStore(scoreQueue.subscribe, scoreQueue.getState)
