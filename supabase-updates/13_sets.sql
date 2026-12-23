-- BEST-OF-3 SETS
-- Paste this whole file into the Supabase SQL Editor and run it. Safe to run again; it keeps your data.

-- 1 is a single set, as before. The third set of a best of 3 has its own points limit.
alter table public.tournaments add column if not exists best_of int not null default 1 check (best_of in (1, 3));
alter table public.tournaments add column if not exists third_set_points int not null default 15
  check (third_set_points between 1 and 99);

-- score_a and score_b are the set being played. Sets already played are in set_scores, as [[25,20],[18,25]].
alter table public.matches add column if not exists sets_a int not null default 0;
alter table public.matches add column if not exists sets_b int not null default 0;
alter table public.matches add column if not exists set_scores jsonb not null default '[]';

-- The format can't change once a match has started, because scores would change meaning.
create or replace function public.lock_match_format()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.best_of, new.third_set_points) is distinct from (old.best_of, old.third_set_points)
     and exists (select 1 from public.matches where tournament_id = new.id and status <> 'SCHEDULED') then
    raise exception 'The number of sets can''t change because a match has already started.';
  end if;
  return new;
end $$;
drop trigger if exists tournaments_lock_format on public.tournaments;
create trigger tournaments_lock_format before update of best_of, third_set_points on public.tournaments
  for each row execute function public.lock_match_format();

-- Refuses more points once a set has been won, even when two people keep score at once.
create or replace function public.check_score_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_limit int; v_by_two boolean;
begin
  if new.score_a <= old.score_a and new.score_b <= old.score_b then return new; end if;
  select case when points_to_win is not null and best_of = 3 and old.sets_a = 1 and old.sets_b = 1
      then third_set_points else points_to_win end, win_by_two into v_limit, v_by_two
  from public.tournaments where id = new.tournament_id;
  if v_limit is not null and greatest(old.score_a, old.score_b) >= v_limit
     and (not v_by_two or abs(old.score_a - old.score_b) >= 2) then
    raise exception 'This is already won at % to %.',
      greatest(old.score_a, old.score_b), least(old.score_a, old.score_b);
  end if;
  return new;
end $$;

-- Who may keep score. 14_scorekeepers.sql adds scorekeepers.
create or replace function public.assert_can_score()
returns void language plpgsql stable set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Only organizers can keep score.'; end if;
end $$;

-- Puts a match on court, or back to not started.
create or replace function public.start_match(p_match uuid, p_live boolean)
returns void language plpgsql set search_path = '' as $$
begin
  perform public.assert_can_score();
  update public.matches set status = case when p_live then 'LIVE' else 'SCHEDULED' end
  where id = p_match and status <> 'FINISHED' and team_a_id is not null and team_b_id is not null;
  if not found then raise exception 'This match can''t start: it is finished, or its teams aren''t known yet.'; end if;
end $$;

create or replace function public.bump_score(p_match uuid, p_slot text, p_delta int)
returns void language plpgsql set search_path = '' as $$
begin
  perform public.assert_can_score();
  if p_delta not in (1, -1) then raise exception 'Points change one at a time.'; end if;
  update public.matches set
    score_a = case when p_slot = 'A' then greatest(0, score_a + p_delta) else score_a end,
    score_b = case when p_slot = 'B' then greatest(0, score_b + p_delta) else score_b end
  where id = p_match and status = 'LIVE';
end $$;

-- Only used by the functions below. Called directly, the table's own rules still apply.
create or replace function public.place_team(p_match uuid, p_slot text, p_team uuid)
returns void language sql set search_path = '' as $$
  update public.matches set
    team_a_id = case when p_slot = 'A' then p_team else team_a_id end,
    team_b_id = case when p_slot = 'B' then p_team else team_b_id end
  where id = p_match;
$$;

-- Single set: the higher score wins the match. Best of 3: it wins the set, and the match at two sets.
create or replace function public.finish_match(p_match uuid)
returns void language plpgsql set search_path = '' as $$
declare m public.matches; v_best_of int; v_a_won boolean; w uuid; l uuid;
begin
  perform public.assert_can_score();
  select * into m from public.matches where id = p_match for update;
  if m.status = 'FINISHED' then return; end if;
  if m.team_a_id is null or m.team_b_id is null then
    raise exception 'Both teams must be known before a match can finish.';
  end if;
  if m.score_a = m.score_b then raise exception 'The score is tied, so there is no winner yet.'; end if;
  v_a_won := m.score_a > m.score_b;
  select best_of into v_best_of from public.tournaments where id = m.tournament_id;
  if v_best_of = 3 then
    update public.matches set
      set_scores = set_scores || jsonb_build_array(jsonb_build_array(score_a, score_b)),
      sets_a = sets_a + v_a_won::int, sets_b = sets_b + (not v_a_won)::int, score_a = 0, score_b = 0
    where id = p_match returning * into m;
    if greatest(m.sets_a, m.sets_b) < 2 then return; end if;
  end if;
  if v_a_won then w := m.team_a_id; l := m.team_b_id;
  else w := m.team_b_id; l := m.team_a_id; end if;
  update public.matches set status = 'FINISHED', winner_id = w where id = p_match;
  if m.next_match_id is not null then
    perform public.place_team(m.next_match_id, m.next_slot, w);
  end if;
  if m.loser_next_match_id is not null then
    perform public.place_team(m.loser_next_match_id, m.loser_next_slot, l);
  end if;
end $$;

-- Takes the last finished set back into play. Does nothing in a single-set match.
create or replace function public.undo_set(p_match uuid)
returns void language plpgsql set search_path = '' as $$
declare m public.matches; v_a int; v_b int;
begin
  perform public.assert_can_score();
  select * into m from public.matches where id = p_match for update;
  if m.status is distinct from 'LIVE' or jsonb_array_length(m.set_scores) = 0 then return; end if;
  if m.score_a + m.score_b > 0 then raise exception 'Take back this set''s points first.'; end if;
  v_a := (m.set_scores -> -1 ->> 0)::int;
  v_b := (m.set_scores -> -1 ->> 1)::int;
  update public.matches set set_scores = set_scores - (-1), score_a = v_a, score_b = v_b,
    sets_a = sets_a - (v_a > v_b)::int, sets_b = sets_b - (v_b > v_a)::int
  where id = p_match;
end $$;

-- Undoes finish_match, unless a following match has already started.
create or replace function public.reopen_match(p_match uuid)
returns void language plpgsql set search_path = '' as $$
declare m public.matches;
begin
  perform public.assert_can_score();
  select * into m from public.matches where id = p_match for update;
  if m.status is distinct from 'FINISHED' then return; end if;
  if exists (select 1 from public.matches
             where id in (m.next_match_id, m.loser_next_match_id) and status <> 'SCHEDULED') then
    raise exception 'The next match has already started, so this one cannot be reopened.';
  end if;
  if m.next_match_id is not null then
    perform public.place_team(m.next_match_id, m.next_slot, null);
  end if;
  if m.loser_next_match_id is not null then
    perform public.place_team(m.loser_next_match_id, m.loser_next_slot, null);
  end if;
  update public.matches set status = 'LIVE', winner_id = null where id = p_match;
  perform public.undo_set(p_match);
end $$;

grant execute on function public.start_match(uuid, boolean), public.undo_set(uuid) to authenticated;

-- Makes the change visible to the site straight away.
notify pgrst, 'reload schema';
