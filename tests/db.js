import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'

export const ADMIN = '00000000-0000-4000-8000-000000000001'
export const KEEPER = '00000000-0000-4000-8000-000000000002'
const USERS = { admin: ADMIN, keeper: KEEPER, member: '00000000-0000-4000-8000-000000000003' }
const root = new URL('../', import.meta.url)
const read = path => readFileSync(new URL(path, root), 'utf8')

// The parts of Supabase the SQL files rely on.
const SUPABASE = `
  create role anon; create role authenticated;
  create schema auth; create schema storage;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid, bucket_id text);
  alter default privileges in schema public grant all on tables to anon, authenticated;
  insert into auth.users values ('${ADMIN}', 'admin@example.com'), ('${KEEPER}', 'keeper@example.com');`

/** A fresh in-memory database with the schema and every update, plus one tournament. */
export async function createDb () {
  const db = await PGlite.create({ extensions: { pgcrypto } })
  await db.exec(SUPABASE)
  const updates = readdirSync(new URL('supabase-updates/', root)).filter(f => f.endsWith('.sql'))
    .sort((a, b) => parseInt(a) - parseInt(b))
  const runAll = async () => {
    await db.exec(read('SUPABASE_SCHEMA.sql'))
    for (const file of updates) await db.exec(read(`supabase-updates/${file}`))
  }
  await runAll()
  await db.exec(`insert into public.admins (user_id) values ('${ADMIN}')`)

  const one = async (sql, args) => (await db.query(sql, args)).rows[0]
  /** Runs a query with a visitor's or admin's rights, as the site does. */
  const as = async (who, sql, args) => {
    await db.exec(`set role ${who === 'anon' ? 'anon' : 'authenticated'}; set test.uid = '${USERS[who] || ''}'`)
    try { return await one(sql, args) } finally { await db.exec("reset role; set test.uid = ''") }
  }
  const { id: tournament } = await one(
    "insert into public.tournaments (name, date, max_teams_per_division) values ('Open', current_date + 30, 2) returning id")
  return { db, one, as, tournament, runAll, rerun: file => db.exec(read(`supabase-updates/${file}`)) }
}
