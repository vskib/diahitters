import { createClient } from '@supabase/supabase-js'
import { plainError } from './errors.js'
import { uuid } from './uuid.js'

const url = import.meta.env.VITE_SUPABASE_URL
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isConfigured = Boolean(url && anon && !url.includes('YOUR-PROJECT'))

const connect = auth => createClient(
  isConfigured ? url : 'http://localhost',
  isConfigured ? anon : 'not-configured',
  { ...(auth && { auth }), ...(!isConfigured && { global: { fetch: notConnected } }) }
)

export const supabase = connect()

/** Always reads as a visitor, even when someone is signed in. */
export const publicClient = connect({ persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'dh-public' })

/** Answers every request with a readable message until .env has real keys. */
async function notConnected () {
  return new Response(JSON.stringify({ message: "Supabase isn't connected yet." }), {
    status: 400, headers: { 'Content-Type': 'application/json' }
  })
}

/** True when a database function's SQL file hasn't been run yet. */
export const isMissingFunction = error => error?.code === 'PGRST202'

/** Tells an organizer which SQL file to run. */
export const setupStep = file => `One setup step is left: open supabase-updates/${file}, paste it into the Supabase SQL Editor and run it. Then reload this page.`

/** True when an optional table's SQL file hasn't been run yet. */
export const isMissingTable = error => ['42P01', 'PGRST205'].includes(error?.code)

/** Reads every row, a page at a time, because the database sends 1000 at most. makeQuery must sort by something unique. */
export async function readAll (makeQuery) {
  const rows = []
  while (true) {
    const { data, error } = await makeQuery().range(rows.length, rows.length + 999)
    if (error) return { data: null, error }
    rows.push(...data)
    if (data.length < 1000) return { data: rows, error: null }
  }
}

const BUCKET = 'payment-screenshots'

export async function uploadScreenshot (file) {
  const ext = { 'image/png': 'png', 'image/webp': 'webp' }[file.type] || 'jpg'
  const path = `${uuid()}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type })
  if (error) throw new Error("Your screenshot wasn't uploaded. " + plainError(error))
  return path
}

export async function screenshotLink (path) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 600)
  if (error) throw new Error(plainError(error))
  return data.signedUrl
}

let channelCount = 0

/** Calls onChange on any change to the table. Returns the unsubscribe function. */
export function watchTable (table, onChange, filter) {
  if (!isConfigured) return () => {}
  const channel = supabase
    .channel(`${table}-${++channelCount}`)
    .on('postgres_changes', { event: '*', schema: 'public', table, ...(filter && { filter }) }, onChange)
    .subscribe()
  return () => { supabase.removeChannel(channel) }
}

export const MATCH_SELECT =
  '*, team_a:teams!matches_team_a_id_fkey(id,team_name), team_b:teams!matches_team_b_id_fkey(id,team_name)'
