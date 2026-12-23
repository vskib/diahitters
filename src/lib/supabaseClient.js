import { createClient } from '@supabase/supabase-js'
import { uuid } from './uuid.js'

const url = import.meta.env.VITE_SUPABASE_URL
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isConfigured = Boolean(url && anon && !url.includes('YOUR-PROJECT'))

export const supabase = createClient(
  isConfigured ? url : 'http://localhost',
  isConfigured ? anon : 'not-configured',
  isConfigured ? {} : { global: { fetch: notConnected } }
)

/** Answers every request with a readable message until .env has real keys. */
async function notConnected () {
  return new Response(JSON.stringify({ message: "Supabase isn't connected yet." }), {
    status: 400, headers: { 'Content-Type': 'application/json' }
  })
}

/** True when an optional table's SQL file hasn't been run yet. */
export const isMissingTable = error => ['42P01', 'PGRST205'].includes(error?.code)

const BUCKET = 'payment-screenshots'

export async function uploadScreenshot (file) {
  const ext = { 'image/png': 'png', 'image/webp': 'webp' }[file.type] || 'jpg'
  const path = `${uuid()}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type })
  if (error) throw new Error('Screenshot upload failed: ' + error.message)
  return path
}

export async function screenshotLink (path) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 600)
  if (error) throw error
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
