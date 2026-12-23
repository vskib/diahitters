-- FORFEITS AND WITHDRAWN TEAMS
-- Run 14_scorekeepers.sql first. Then paste this whole file into the Supabase SQL Editor and run it.
-- Safe to run again; it keeps your data.

alter table public.matches add column if not exists by_forfeit boolean not null default false;
alter table public.teams add column if not exists withdrawn_at timestamptz;

-- Gives the match to the other team. Points already played stay. Only used by the functions below.
create or replace function public.award_forfeit(p_match uuid, p_loser uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.matches; w uuid;
begin
  select * into m from public.matches where id = p_match for update;
  if m.status = 'FINISHED' then return; end if;
  w := case when p_loser = m.team_a_id then m.team_b_id else m.team_a_id end;
  update public.matches set status = 'FINISHED', winner_id = w, by_forfeit = true where id = p_match;
  if m.next_match_id is not null then perform public.place_team(m.next_match_id, m.next_slot, w); end if;
  if m.loser_next_match_id is not null then
    perform public.place_team(m.loser_next_match_id, m.loser_next_slot, p_loser);
  end if;
end $$;

create or replace function public.forfeit_match(p_match uuid, p_team uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.matches;
begin
  perform public.assert_can_score();
  select * into m from public.matches where id = p_match for update;
  if not found then raise exception 'This match no longer exists.'; end if;
  if m.status = 'FINISHED' then raise exception 'This match is already finished.'; end if;
  if m.team_a_id is null or m.team_b_id is null then
    raise exception 'Both teams must be known before a match can be forfeited.';
  end if;
  if p_team is null or p_team not in (m.team_a_id, m.team_b_id) then
    raise exception 'That team isn''t playing in this match.';
  end if;
  perform public.award_forfeit(p_match, p_team);
end $$;

-- A withdrawn team can still be placed in a later match, for example in a lower bracket.
-- The match settles as soon as its opponent is known. If both have withdrawn, team B goes through.
create or replace function public.settle_withdrawn()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_loser uuid;
begin
  if new.status <> 'SCHEDULED' or new.team_a_id is null or new.team_b_id is null then return null; end if;
  select id into v_loser from public.teams
  where id in (new.team_a_id, new.team_b_id) and withdrawn_at is not null order by id = new.team_a_id desc limit 1;
  if v_loser is not null then perform public.award_forfeit(new.id, v_loser); end if;
  return null;
end $$;
drop trigger if exists matches_settle_withdrawn on public.matches;
create trigger matches_settle_withdrawn after update of team_a_id, team_b_id on public.matches
  for each row execute function public.settle_withdrawn();

create or replace function public.set_withdrawn(p_team uuid, p_withdrawn boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_match uuid;
begin
  perform public.assert_admin();
  update public.teams set withdrawn_at = case when p_withdrawn then coalesce(withdrawn_at, now()) end where id = p_team;
  if not found then raise exception 'This team no longer exists.'; end if;
  if not p_withdrawn then return; end if;
  for v_match in select id from public.matches where p_team in (team_a_id, team_b_id)
    and team_a_id is not null and team_b_id is not null and status <> 'FINISHED' order by round_order, slot_index
  loop
    perform public.award_forfeit(v_match, p_team);
  end loop;
end $$;

-- Takes back a match that settled by itself because of a withdrawn team, and any that followed from it.
create or replace function public.unwind_forfeit(p_match uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.matches;
begin
  select * into m from public.matches where id = p_match for update;
  if not found or not m.by_forfeit or m.score_a + m.score_b > 0 or jsonb_array_length(m.set_scores) > 0
     or not exists (select 1 from public.teams where id in (m.team_a_id, m.team_b_id) and withdrawn_at is not null) then
    return;
  end if;
  perform public.unwind_forfeit(m.next_match_id);
  perform public.unwind_forfeit(m.loser_next_match_id);
  if exists (select 1 from public.matches
             where id in (m.next_match_id, m.loser_next_match_id) and status <> 'SCHEDULED') then return; end if;
  update public.matches set status = 'SCHEDULED', winner_id = null, by_forfeit = false where id = p_match;
  if m.next_match_id is not null then perform public.place_team(m.next_match_id, m.next_slot, null); end if;
  if m.loser_next_match_id is not null then
    perform public.place_team(m.loser_next_match_id, m.loser_next_slot, null);
  end if;
end $$;

-- As in 13_sets.sql, and it also takes back a forfeit.
create or replace function public.reopen_match(p_match uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.matches; v_team text;
begin
  perform public.assert_can_score();
  select * into m from public.matches where id = p_match for update;
  if m.status is distinct from 'FINISHED' then return; end if;
  if m.by_forfeit then
    select team_name into v_team from public.teams
    where id in (m.team_a_id, m.team_b_id) and withdrawn_at is not null limit 1;
    if v_team is not null then
      raise exception '% has withdrawn. An admin can undo that under Teams first.', v_team;
    end if;
  end if;
  perform public.unwind_forfeit(m.next_match_id);
  perform public.unwind_forfeit(m.loser_next_match_id);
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
  update public.matches set winner_id = null, by_forfeit = false,
    status = case when m.by_forfeit and m.score_a + m.score_b = 0 and jsonb_array_length(m.set_scores) = 0
      then 'SCHEDULED' else 'LIVE' end
  where id = p_match;
  if not m.by_forfeit then perform public.undo_set(p_match); end if;
end $$;

revoke execute on function public.award_forfeit(uuid, uuid), public.unwind_forfeit(uuid),
  public.settle_withdrawn() from public, anon, authenticated;
grant execute on function public.forfeit_match(uuid, uuid), public.set_withdrawn(uuid, boolean) to authenticated;

-- Makes the change visible to the site straight away.
notify pgrst, 'reload schema';
