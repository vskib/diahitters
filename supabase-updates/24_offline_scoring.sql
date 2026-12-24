-- SCORING ON WEAK WI-FI
-- Run 13_sets.sql and 14_scorekeepers.sql first. Then paste this whole file into the Supabase SQL Editor and run it.
-- Safe to run again; it keeps your data.

-- The id of every point saved from a phone, so one that is sent twice counts once.
create table if not exists public.saved_points (
  id uuid primary key,
  match_id uuid not null references public.matches(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists saved_points_match_idx on public.saved_points(match_id);
-- No policies: the site reaches this table only through the function below.
alter table public.saved_points enable row level security;
revoke all on public.saved_points from anon, authenticated;

-- p_set is how many sets were finished when the point was tapped, so a late point can't land in the next set.
create or replace function public.save_point(p_id uuid, p_match uuid, p_slot text, p_delta int, p_set int)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.matches;
begin
  perform public.assert_can_score();
  select * into m from public.matches where id = p_match for update;
  if not found then raise exception 'This match was removed, so its points can''t be saved.'; end if;
  -- Checked first: a point that was already counted is fine, even if its set has ended since.
  insert into public.saved_points (id, match_id) values (p_id, p_match) on conflict (id) do nothing;
  if not found then return; end if;
  if m.status <> 'LIVE' then raise exception 'This match is no longer being played, so the point wasn''t added.'; end if;
  if jsonb_array_length(m.set_scores) <> p_set then
    raise exception 'That set has already ended, so the point wasn''t added.';
  end if;
  if p_slot is null or p_slot not in ('A', 'B') then raise exception 'Choose a team.'; end if;
  perform public.bump_score(p_match, p_slot, p_delta);
end $$;

revoke execute on function public.save_point(uuid, uuid, text, int, int) from public, anon;
grant execute on function public.save_point(uuid, uuid, text, int, int) to authenticated;

notify pgrst, 'reload schema';
