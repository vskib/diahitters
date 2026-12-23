-- TOURNAMENT TYPE
-- Paste this whole file into the Supabase SQL Editor and run it. Safe to run again; it keeps your data.

-- REGULAR = regular tournament, ODL = one day league, SHUFFLE = shuffle game event
alter table public.tournaments add column if not exists type text not null default 'REGULAR'
  check (type in ('REGULAR','ODL','SHUFFLE'));

-- Makes the change visible to the site straight away.
notify pgrst, 'reload schema';
