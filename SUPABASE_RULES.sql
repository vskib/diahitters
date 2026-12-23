-- =====================================================================
--  DIAMOND HITTERS - scoring and house rules for each tournament
--  Run SUPABASE_SCHEMA.sql first, then paste this file into the SQL Editor
--  and run it. Safe to run again. Existing tournaments keep having no limit.
-- =====================================================================

-- Points needed to win a match, for example 21. Empty means no limit.
alter table public.tournaments add column if not exists points_to_win int
  check (points_to_win between 1 and 99);
-- When true, a match goes on past the limit until a team leads by 2.
alter table public.tournaments add column if not exists win_by_two boolean not null default true;
-- Any other rules, one per entry.
alter table public.tournaments add column if not exists rules text[] not null default '{}';

-- Refuses more points once a match has been won, even when two people keep score at once.
create or replace function public.check_score_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_limit int; v_by_two boolean;
begin
  if new.score_a <= old.score_a and new.score_b <= old.score_b then return new; end if;
  select points_to_win, win_by_two into v_limit, v_by_two
  from public.tournaments where id = new.tournament_id;
  if v_limit is not null and greatest(old.score_a, old.score_b) >= v_limit
     and (not v_by_two or abs(old.score_a - old.score_b) >= 2) then
    raise exception 'This match is already won at % to %.',
      greatest(old.score_a, old.score_b), least(old.score_a, old.score_b);
  end if;
  return new;
end $$;

drop trigger if exists matches_score_limit on public.matches;
create trigger matches_score_limit before update of score_a, score_b on public.matches
  for each row execute function public.check_score_limit();

-- Makes the new columns visible to the site straight away.
notify pgrst, 'reload schema';
