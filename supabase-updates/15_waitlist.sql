-- WAITLIST FOR FULL DIVISIONS
-- Run 11_payment_fix.sql first. Then paste this whole file into the Supabase SQL Editor and run it.
-- Safe to run again; it keeps your data.

-- WAITLISTED teams haven't paid. OFFERED teams have a spot held for them until offer_expires_at.
alter table public.teams add column if not exists offer_expires_at timestamptz;
alter table public.teams alter column payment_method drop not null;
alter table public.teams alter column payment_ref_no drop not null;
alter table public.teams drop constraint if exists teams_payment_status_check;
alter table public.teams add constraint teams_payment_status_check
  check (payment_status in ('PENDING', 'APPROVED', 'REJECTED', 'WAITLISTED', 'OFFERED'));
alter table public.teams drop constraint if exists teams_payment_given;
alter table public.teams add constraint teams_payment_given check (payment_status in ('WAITLISTED', 'OFFERED')
  or (payment_method is not null and payment_ref_no is not null));

-- Teams that hold a spot. Rejected and waiting teams don't, and neither does an offer that ran out.
create or replace function public.spots_taken(p_tournament uuid, p_division text, p_except uuid default null)
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.teams
  where tournament_id = p_tournament and division = p_division and id is distinct from p_except
    and (payment_status in ('PENDING', 'APPROVED') or (payment_status = 'OFFERED' and offer_expires_at > now()));
$$;
create or replace function public.teams_waiting(p_tournament uuid, p_division text)
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.teams
  where tournament_id = p_tournament and division = p_division and payment_status = 'WAITLISTED';
$$;

-- For the registration page. While teams are waiting, free spots go to them first.
create or replace function public.division_spots(p_tournament uuid)
returns table (division text, spots_left int, waiting int, can_register boolean)
language sql stable security definer set search_path = '' as $$
  select s.division, s.spots_left, s.waiting, s.spots_left > 0 and s.waiting = 0
  from (
    select d as division, greatest(0, t.max_teams_per_division - public.spots_taken(t.id, d)) as spots_left,
      public.teams_waiting(t.id, d) as waiting
    from public.tournaments t, unnest(t.divisions) d where t.id = p_tournament
  ) s;
$$;

-- Checks and saves a team and its roster. Only register_team and join_waitlist may use it.
create or replace function public.create_team(
  p_waitlist boolean, p_tournament_id uuid, p_division text, p_team_name text, p_captain_name text,
  p_contact_number text, p_payment_method text, p_payment_ref_no text, p_screenshot_path text, p_players jsonb
) returns text language plpgsql set search_path = '' as $$
declare
  t public.tournaments;
  v_team uuid;
  v_code text;
  v_ref text := upper(regexp_replace(coalesce(p_payment_ref_no, ''), '\s', '', 'g'));
  v_tries int := 0;
  v_can_register boolean;
begin
  select * into t from public.tournaments where id = p_tournament_id for update;
  if not found or t.status <> 'OPEN'
     or (now() at time zone 'Asia/Manila')::date > t.registration_closes then
    raise exception 'Registration for this tournament is closed.';
  end if;
  if p_division is null or not (p_division = any (t.divisions)) then
    raise exception 'That division is not part of this tournament.';
  end if;
  if trim(coalesce(p_team_name, '')) = '' or trim(coalesce(p_captain_name, '')) = ''
     or trim(coalesce(p_contact_number, '')) = ''
     or (not p_waitlist and (length(v_ref) < 4 or p_payment_method is null or coalesce(p_screenshot_path, '') = '')) then
    raise exception 'Please complete every required field.';
  end if;
  if p_players is null or jsonb_typeof(p_players) <> 'array'
     or jsonb_array_length(p_players) not between 6 and 20 then
    raise exception 'A roster needs between 6 and 20 players.';
  end if;
  select s.can_register into v_can_register from public.division_spots(t.id) s where s.division = p_division;
  if not p_waitlist and not v_can_register then
    raise exception 'This division is already full. You can join its waitlist instead.';
  end if;
  if p_waitlist and v_can_register then
    raise exception 'This division has a free spot, so you can register now.';
  end if;

  loop
    v_tries := v_tries + 1;
    v_code := 'DH-' || case when v_tries <= 20
      then (1000 + floor(random() * 9000))::int::text
      else (100000 + floor(random() * 900000))::int::text end;
    exit when not exists (select 1 from public.teams where tracking_code = v_code);
  end loop;

  insert into public.teams (tournament_id, tracking_code, team_name, division, captain_name,
    contact_number, payment_method, payment_ref_no, screenshot_url, payment_status)
  values (t.id, v_code, trim(p_team_name), p_division, trim(p_captain_name), trim(p_contact_number),
    case when not p_waitlist then p_payment_method end, case when not p_waitlist then v_ref end,
    case when not p_waitlist then p_screenshot_path end, case when p_waitlist then 'WAITLISTED' else 'PENDING' end)
  returning id into v_team;

  insert into public.team_players (team_id, player_name, jersey_number, position)
  select v_team, trim(x.player_name), x.jersey_number, x.position
  from jsonb_to_recordset(p_players) as x(player_name text, jersey_number int, position text);

  return v_code;
end $$;

create or replace function public.register_team(
  p_tournament_id uuid, p_division text, p_team_name text, p_captain_name text,
  p_contact_number text, p_payment_method text, p_payment_ref_no text,
  p_screenshot_path text, p_players jsonb
) returns text language sql security definer set search_path = '' as $$
  select public.create_team(false, p_tournament_id, p_division, p_team_name, p_captain_name,
    p_contact_number, p_payment_method, p_payment_ref_no, p_screenshot_path, p_players);
$$;

create or replace function public.join_waitlist(
  p_tournament_id uuid, p_division text, p_team_name text, p_captain_name text, p_contact_number text, p_players jsonb
) returns text language sql security definer set search_path = '' as $$
  select public.create_team(true, p_tournament_id, p_division, p_team_name, p_captain_name,
    p_contact_number, null, null, null, p_players);
$$;

-- Holds a spot for a waiting team. Offering again gives it more time.
create or replace function public.offer_spot(p_team uuid, p_hours int)
returns void language plpgsql set search_path = '' as $$
declare t public.teams; tr public.tournaments;
begin
  perform public.assert_admin();
  if p_hours is null or p_hours not between 1 and 168 then raise exception 'Hold the spot for 1 to 168 hours.'; end if;
  select * into t from public.teams where id = p_team;
  select * into tr from public.tournaments where id = t.tournament_id for update;
  select * into t from public.teams where id = p_team for update;
  if not found or t.payment_status not in ('WAITLISTED', 'OFFERED') then
    raise exception 'This team is no longer on the waitlist.';
  end if;
  if tr.status not in ('OPEN', 'CLOSED') or (now() at time zone 'Asia/Manila')::date > tr.date then
    raise exception 'This tournament has already started.';
  end if;
  if public.spots_taken(t.tournament_id, t.division, t.id) >= tr.max_teams_per_division then
    raise exception 'This division has no free spot to offer yet.';
  end if;
  update public.teams set payment_status = 'OFFERED', offer_expires_at = now() + make_interval(hours => p_hours)
  where id = p_team;
end $$;

-- Why a rejected or invited team can't send a payment now, or null when it can.
create or replace function public.payment_fix_problem(p_team uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when tr.status not in ('OPEN', 'CLOSED') or (now() at time zone 'Asia/Manila')::date > tr.date
      then 'This tournament has already started, so the payment can no longer be changed.'
    when t.payment_status = 'OFFERED' and coalesce(t.offer_expires_at <= now(), true)
      then 'The time to pay for this spot has run out. Contact the organizers before sending money.'
    when public.spots_taken(t.tournament_id, t.division, t.id) >= tr.max_teams_per_division
      then 'This division filled up after the payment was rejected. Contact the organizers before sending money.'
  end
  from public.teams t join public.tournaments tr on tr.id = t.tournament_id
  where t.id = p_team;
$$;

-- What the status page needs to show the payment form. Empty when the team has nothing to pay.
create or replace function public.payment_fix_info(p_code text)
returns table (fee numeric, problem text)
language sql stable security definer set search_path = '' as $$
  select tr.registration_fee, public.payment_fix_problem(t.id)
  from public.teams t join public.tournaments tr on tr.id = t.tournament_id
  where t.tracking_code = upper(trim(p_code)) and t.payment_status in ('REJECTED', 'OFFERED');
$$;

-- As in 11_payment_fix.sql, and it also takes the first payment of a team that was offered a spot.
create or replace function public.resubmit_payment(
  p_code text, p_contact text, p_method text, p_ref_no text, p_screenshot_path text
) returns text language plpgsql security definer set search_path = '' as $$
declare
  t public.teams;
  v_ref text := upper(regexp_replace(coalesce(p_ref_no, ''), '\s', '', 'g'));
  v_problem text;
begin
  select * into t from public.teams where tracking_code = upper(trim(p_code));
  if not found then return 'WRONG_DETAILS'; end if;
  perform 1 from public.tournaments where id = t.tournament_id for update;
  select * into t from public.teams where id = t.id for update;
  if coalesce(t.payment_status, '') not in ('REJECTED', 'OFFERED') then
    raise exception 'This registration has no payment to send.';
  end if;

  delete from public.payment_fix_attempts where tried_at < now() - interval '1 hour';
  if (select count(*) from public.payment_fix_attempts where team_id = t.id) >= 5 then return 'TOO_MANY'; end if;
  if public.phone_key(p_contact) is distinct from public.phone_key(t.contact_number)
     or public.phone_key(p_contact) is null then
    insert into public.payment_fix_attempts (team_id) values (t.id);
    return 'WRONG_DETAILS';
  end if;

  v_problem := public.payment_fix_problem(t.id);
  if v_problem is not null then raise exception '%', v_problem; end if;
  if length(v_ref) < 4 or coalesce(p_method, '') not in ('GCash', 'Maya', 'Bank')
     or coalesce(p_screenshot_path, '') !~ '^[0-9a-f-]{36}\.(png|jpg|webp)$' then
    raise exception 'Add your payment method, reference number and screenshot.';
  end if;

  update public.teams set payment_method = p_method, payment_ref_no = v_ref,
    screenshot_url = p_screenshot_path, payment_status = 'PENDING', offer_expires_at = null
  where id = t.id;
  delete from public.payment_fix_attempts where team_id = t.id;
  return 'OK';
end $$;

revoke execute on function public.create_team(boolean, uuid, text, text, text, text, text, text, text, jsonb),
  public.payment_fix_problem(uuid) from public, anon, authenticated;
grant execute on function public.division_spots(uuid),
  public.join_waitlist(uuid, text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.offer_spot(uuid, int) to authenticated;

-- Makes the change visible to the site straight away.
notify pgrst, 'reload schema';
