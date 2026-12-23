-- ONE SCHEDULE FOR ALL DIVISIONS
-- Paste this whole file into the Supabase SQL Editor and run it. Safe to run again; it keeps your data.

-- How long the match has its court. Matches made before this update get the time between
-- their division's rounds, which is the length they were scheduled with, or else 90 minutes.
do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'matches' and column_name = 'duration_minutes') then
    alter table public.matches add column duration_minutes int not null default 90
      check (duration_minutes between 10 and 240);
    update public.matches m set duration_minutes = g.minutes
    from (
      select tournament_id, division, min(gap) as minutes
      from (
        select tournament_id, division, (extract(epoch from scheduled_at
          - lag(scheduled_at) over (partition by tournament_id, division order by scheduled_at)) / 60)::int as gap
        from (select distinct tournament_id, division, scheduled_at from public.matches where scheduled_at is not null) times
      ) gaps
      where gap between 10 and 240
      group by tournament_id, division
    ) g
    where m.tournament_id = g.tournament_id and m.division = g.division;
  end if;
end $$;

-- Why these matches can't be played as scheduled, or null when they can. Finished matches never count.
-- Clashes between two matches that are both in p_ignore are left out.
create or replace function public.schedule_problem(p_matches uuid[], p_ignore uuid[] default '{}')
returns text language plpgsql stable set search_path = '' as $$
declare r record;
begin
  select b.court_number as court, b.scheduled_at as at, replace(replace(b.division, 'Womens', 'Women''s'), 'Mens', 'Men''s') as division, b.round_name into r
  from public.matches a
  join public.matches b on b.tournament_id = a.tournament_id and b.id <> a.id
    and b.court_number = a.court_number
    and a.scheduled_at < b.scheduled_at + make_interval(mins => b.duration_minutes)
    and b.scheduled_at < a.scheduled_at + make_interval(mins => a.duration_minutes)
  where a.id = any (p_matches) and a.status <> 'FINISHED' and b.status <> 'FINISHED'
    and not (a.id = any (p_ignore) and b.id = any (p_ignore))
  order by b.scheduled_at limit 1;
  if found then
    return format('Court %s is taken by the %s %s at %s.', r.court, r.division, r.round_name,
      to_char(r.at at time zone 'Asia/Manila', 'FMMon FMDD, FMHH12:MI AM'));
  end if;

  select replace(replace(f.division, 'Womens', 'Women''s'), 'Mens', 'Men''s') as division, f.round_name as before, n.round_name as after,
    f.scheduled_at + make_interval(mins => f.duration_minutes) as over into r
  from public.matches f
  join public.matches n on n.id in (f.next_match_id, f.loser_next_match_id)
  where (f.id = any (p_matches) or n.id = any (p_matches))
    and f.status <> 'FINISHED' and n.status <> 'FINISHED'
    and n.scheduled_at < f.scheduled_at + make_interval(mins => f.duration_minutes)
    and not (f.id = any (p_ignore) and n.id = any (p_ignore))
  limit 1;
  if found then
    return format('The %s %s can''t start before the %s that leads to it is over, at %s.', r.division, r.after, r.before,
      to_char(r.over at time zone 'Asia/Manila', 'FMMon FMDD, FMHH12:MI AM'));
  end if;
  return null;
end $$;

-- Changes the court and time of one match. The score stays as it is.
create or replace function public.move_match(p_match uuid, p_court int, p_at timestamptz)
returns void language plpgsql set search_path = '' as $$
declare v_tournament uuid; v_problem text;
begin
  perform public.assert_admin();
  if p_at is null or p_court is null or p_court not between 1 and 20 then
    raise exception 'Choose a time and a court from 1 to 20.';
  end if;
  select tournament_id into v_tournament from public.matches where id = p_match;
  -- One schedule change at a time, so two admins can't take the same court.
  perform 1 from public.tournaments where id = v_tournament for update;
  update public.matches set court_number = p_court, scheduled_at = p_at
  where id = p_match and status <> 'FINISHED';
  if not found then raise exception 'This match is finished or no longer exists.'; end if;
  v_problem := public.schedule_problem(array[p_match]);
  if v_problem is not null then raise exception '%', v_problem; end if;
end $$;

-- Running late: moves every match of one day that hasn't started. Returns how many moved.
create or replace function public.delay_matches(p_tournament uuid, p_day date, p_minutes int)
returns int language plpgsql set search_path = '' as $$
declare v_ids uuid[]; v_problem text;
begin
  perform public.assert_admin();
  if p_minutes is null or p_minutes not between 1 and 600 then
    raise exception 'Enter a delay from 1 to 600 minutes.';
  end if;
  perform 1 from public.tournaments where id = p_tournament for update;
  with moved as (
    update public.matches set scheduled_at = scheduled_at + make_interval(mins => p_minutes)
    where tournament_id = p_tournament and status = 'SCHEDULED'
      and (scheduled_at at time zone 'Asia/Manila')::date = p_day
    returning id
  )
  select coalesce(array_agg(id), '{}') into v_ids from moved;
  -- Matches that moved together keep their order, and moving away from a live match never makes it worse,
  -- so only matches of another day can be in the way.
  v_problem := public.schedule_problem(v_ids, v_ids || array(
    select id from public.matches where tournament_id = p_tournament and status = 'LIVE'));
  if v_problem is not null then raise exception '%', v_problem; end if;
  return cardinality(v_ids);
end $$;

-- Same as before, plus match length, and it refuses a bracket that needs a court another division has.
create or replace function public.replace_matches(
  p_tournament_id uuid, p_division text, p_matches jsonb, p_keep_pools boolean default false
) returns void language plpgsql set search_path = '' as $$
declare v_problem text;
begin
  perform public.assert_admin();
  perform 1 from public.tournaments where id = p_tournament_id for update;
  delete from public.matches
  where tournament_id = p_tournament_id and division = p_division
    and not (p_keep_pools and round_name like 'Pool %');
  insert into public.matches (id, tournament_id, division, round_name, round_order, slot_index,
    court_number, scheduled_at, duration_minutes, team_a_id, team_b_id, seed_a, seed_b,
    next_match_id, next_slot, loser_next_match_id, loser_next_slot)
  select x.id, p_tournament_id, p_division, x.round_name, x.round_order, x.slot_index,
    x.court_number, x.scheduled_at, coalesce(x.duration_minutes, 90), x.team_a_id, x.team_b_id, x.seed_a, x.seed_b,
    x.next_match_id, x.next_slot, x.loser_next_match_id, x.loser_next_slot
  from jsonb_to_recordset(p_matches) as x(id uuid, round_name text, round_order int, slot_index int,
    court_number int, scheduled_at timestamptz, duration_minutes int, team_a_id uuid, team_b_id uuid,
    seed_a int, seed_b int, next_match_id uuid, next_slot text, loser_next_match_id uuid, loser_next_slot text);
  v_problem := public.schedule_problem(array(select (m ->> 'id')::uuid from jsonb_array_elements(p_matches) m));
  if v_problem is not null then
    raise exception '% The schedule may have just changed, so try again.', v_problem;
  end if;
end $$;

grant execute on function public.schedule_problem(uuid[], uuid[]), public.move_match(uuid, int, timestamptz),
  public.delay_matches(uuid, date, int) to authenticated;

-- Makes the change visible to the site straight away.
notify pgrst, 'reload schema';
