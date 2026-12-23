-- PLAYER STATS
-- Run 14_scorekeepers.sql first. Then paste this whole file into the Supabase SQL Editor and run it.
-- Safe to run again; it keeps your data.

create table if not exists public.player_stats (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null references public.team_players(id) on delete cascade,
  kind text not null check (kind in ('ACE', 'KILL', 'BLOCK')),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists player_stats_match_idx on public.player_stats(match_id);
create index if not exists player_stats_player_idx on public.player_stats(player_id);
-- No policies: the site reaches this table only through the functions below.
alter table public.player_stats enable row level security;
revoke all on public.player_stats from anon, authenticated;

-- Names and jersey numbers of one match's players, for whoever records its stats.
-- last is the newest stat this account added, which is the one Undo takes back.
create or replace function public.stat_sheet(p_match uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.assert_can_score();
  return (select jsonb_build_object(
    'players', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'team_id', p.team_id, 'name', p.player_name, 'number', p.jersey_number,
        'ACE', (select count(*) from public.player_stats s where s.match_id = m.id and s.player_id = p.id and s.kind = 'ACE'),
        'KILL', (select count(*) from public.player_stats s where s.match_id = m.id and s.player_id = p.id and s.kind = 'KILL'),
        'BLOCK', (select count(*) from public.player_stats s where s.match_id = m.id and s.player_id = p.id and s.kind = 'BLOCK'))
        order by p.jersey_number nulls last, p.player_name)
      from public.team_players p where p.team_id in (m.team_a_id, m.team_b_id)), '[]'),
    'last', (select jsonb_build_object('id', s.id, 'player_id', s.player_id, 'kind', s.kind) from public.player_stats s
      where s.match_id = m.id and s.created_by = auth.uid() order by s.created_at desc, s.id limit 1))
  from public.matches m where m.id = p_match);
end $$;

create or replace function public.add_stat(p_match uuid, p_player uuid, p_kind text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_can_score();
  if not exists (select 1 from public.matches m join public.team_players p on p.team_id in (m.team_a_id, m.team_b_id)
                 where m.id = p_match and p.id = p_player and m.status <> 'SCHEDULED') then
    raise exception 'That player isn''t in this match, or the match hasn''t started.';
  end if;
  insert into public.player_stats (match_id, player_id, kind) values (p_match, p_player, p_kind);
end $$;

create or replace function public.undo_stat(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_can_score();
  delete from public.player_stats where id = p_id;
end $$;

-- Public: never more than five names in each category of a division, even when players are tied.
create or replace function public.stat_leaders(p_tournament uuid)
returns table (division text, kind text, place int, player_name text, team_name text, total int)
language sql stable security definer set search_path = '' as $$
  select r.division, r.kind, r.place, r.player_name, r.team_name, r.total from (
    select m.division, s.kind, p.player_name, t.team_name, count(*)::int as total,
      (row_number() over (partition by m.division, s.kind order by count(*) desc, p.player_name, p.id))::int as place
    from public.player_stats s
    join public.matches m on m.id = s.match_id
    join public.team_players p on p.id = s.player_id
    join public.teams t on t.id = p.team_id
    where m.tournament_id = p_tournament and t.payment_status = 'APPROVED'
    group by m.division, s.kind, p.id, p.player_name, t.team_name
  ) r where r.place <= 5 order by r.division, r.kind, r.place;
$$;

-- The player with the most aces, kills and blocks together. Admins still choose who gets the award.
create or replace function public.mvp_suggestion(p_tournament uuid, p_division text)
returns table (player_name text, team_name text, total int)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  return query select r.player_name, r.team_name, r.total from (
    select p.player_name, t.team_name, count(*)::int as total, rank() over (order by count(*) desc) as place
    from public.player_stats s
    join public.matches m on m.id = s.match_id
    join public.team_players p on p.id = s.player_id
    join public.teams t on t.id = p.team_id
    where m.tournament_id = p_tournament and m.division = p_division
    group by p.id, p.player_name, t.team_name
  ) r where r.place = 1 order by r.player_name;
end $$;

grant execute on function public.stat_leaders(uuid) to anon, authenticated;
grant execute on function public.stat_sheet(uuid), public.add_stat(uuid, uuid, text), public.undo_stat(uuid),
  public.mvp_suggestion(uuid, text) to authenticated;

-- Makes the change visible to the site straight away.
notify pgrst, 'reload schema';
