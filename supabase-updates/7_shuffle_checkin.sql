-- SHUFFLE GAME: players check in only while a shuffle event is OPEN
-- Paste this whole file into the Supabase SQL Editor and run it. Safe to run again; it keeps your data.
-- Run 5_tournament_type.sql first.

-- Admins can still add players at any time through their own policy.
drop policy if exists shuffle_join on public.shuffle_players;
create policy shuffle_join on public.shuffle_players for insert
  with check (
    games_played = 0 and wins = 0 and points_for = 0 and points_against = 0
    and exists (select 1 from public.tournaments t where t.type = 'SHUFFLE' and t.status = 'OPEN')
  );

-- Makes the change visible to the site straight away.
notify pgrst, 'reload schema';
