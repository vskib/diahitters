-- TEAM HISTORY
-- Paste this whole file into the Supabase SQL Editor and run it. Safe to run again; it keeps your data.

-- Registrations of the same team in different tournaments share a history_id. Admins confirm each link.
alter table public.teams add column if not exists history_id uuid;
create index if not exists teams_history_idx on public.teams(history_id);
grant select (history_id) on public.teams to anon;

-- Suggestions an admin has turned down, so they don't come back.
create table if not exists public.team_link_dismissals (
  team_a uuid not null references public.teams(id) on delete cascade,
  team_b uuid not null references public.teams(id) on delete cascade,
  primary key (team_a, team_b)
);
alter table public.team_link_dismissals enable row level security;
drop policy if exists team_link_dismissals_admin on public.team_link_dismissals;
create policy team_link_dismissals_admin on public.team_link_dismissals for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke all on public.team_link_dismissals from anon;
grant select, insert, delete on public.team_link_dismissals to authenticated;

create or replace function public.link_teams(p_a uuid, p_b uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.teams; b public.teams; v_history uuid;
begin
  perform public.assert_admin();
  -- One link at a time, so two admins can't merge the same teams in different ways.
  perform pg_advisory_xact_lock(hashtext('link_teams'));
  select * into a from public.teams where id = p_a;
  select * into b from public.teams where id = p_b;
  if a.id is null or b.id is null or a.id = b.id then raise exception 'Choose two different teams.'; end if;
  v_history := coalesce(a.history_id, b.history_id, gen_random_uuid());
  update public.teams set history_id = v_history
  where id in (a.id, b.id) or history_id in (a.history_id, b.history_id);
  if exists (select 1 from public.teams where history_id = v_history group by tournament_id having count(*) > 1) then
    raise exception 'These can''t be the same team, because both played in the same tournament.';
  end if;
end $$;

create or replace function public.unlink_team(p_team uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_history uuid;
begin
  perform public.assert_admin();
  perform pg_advisory_xact_lock(hashtext('link_teams'));
  select history_id into v_history from public.teams where id = p_team;
  update public.teams set history_id = null where id = p_team;
  -- A single registration left over has nothing to be linked to.
  if (select count(*) from public.teams where history_id = v_history) = 1 then
    update public.teams set history_id = null where history_id = v_history;
  end if;
end $$;
grant execute on function public.link_teams(uuid, uuid), public.unlink_team(uuid) to authenticated;

-- Makes the change visible to the site straight away.
notify pgrst, 'reload schema';
