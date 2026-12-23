-- TEAM CHECK-IN ON GAME DAY
-- Paste this whole file into the Supabase SQL Editor and run it. Safe to run again; it keeps your data.

-- When the organizers marked the team as arrived. Only admins can see or change it.
alter table public.teams add column if not exists arrived_at timestamptz;

-- Makes the change visible to the site straight away.
notify pgrst, 'reload schema';
