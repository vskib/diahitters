-- SHUFFLE GAME: the skill tier is optional
-- Paste this whole file into the Supabase SQL Editor and run it. Safe to run again; it keeps your data.

alter table public.shuffle_players alter column skill_tier drop not null;

-- Makes the change visible to the site straight away.
notify pgrst, 'reload schema';
