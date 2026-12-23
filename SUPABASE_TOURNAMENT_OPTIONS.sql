-- =====================================================================
--  DIAMOND HITTERS - start time and player limit for each tournament
--  Run SUPABASE_SCHEMA.sql first, then paste this file into the SQL Editor
--  and run it. Safe to run again. Existing tournaments keep a limit of 20.
-- =====================================================================

-- Philippine time of the first game, on the tournament's date.
alter table public.tournaments add column if not exists start_time time;

-- Most players one team may register. Every roster needs at least 6.
alter table public.tournaments add column if not exists max_players_per_team int not null default 20
  check (max_players_per_team between 6 and 20);

-- Refuses a registration with too many players, whatever the form allowed.
create or replace function public.check_roster_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_limit int;
begin
  select tr.max_players_per_team into v_limit
  from public.teams t
  join public.tournaments tr on tr.id = t.tournament_id
  where t.id in (select n.team_id from new_players n)
    and (select count(*) from public.team_players p where p.team_id = t.id) > tr.max_players_per_team
  limit 1;
  if found then
    raise exception 'This tournament allows up to % players per team.', v_limit;
  end if;
  return null;
end $$;

drop trigger if exists team_players_limit on public.team_players;
create trigger team_players_limit after insert on public.team_players
  referencing new table as new_players
  for each statement execute function public.check_roster_limit();

-- Makes the new columns visible to the site straight away.
notify pgrst, 'reload schema';
