-- CASH PAYMENTS FOR TEAMS
-- Run 15_waitlist.sql first. Then paste this whole file into the Supabase SQL Editor and run it.
-- Safe to run again; it keeps your data.

-- Cash has no reference number or screenshot. It waits as PENDING until an organizer has received it.
alter table public.teams drop constraint if exists teams_payment_method_check;
alter table public.teams add constraint teams_payment_method_check
  check (payment_method in ('GCash', 'Maya', 'Bank', 'Cash'));
alter table public.teams drop constraint if exists teams_payment_given;
alter table public.teams add constraint teams_payment_given check (payment_status in ('WAITLISTED', 'OFFERED')
  or payment_method = 'Cash' or (payment_method is not null and payment_ref_no is not null));

-- As in 15_waitlist.sql, and it also takes cash.
create or replace function public.create_team(
  p_waitlist boolean, p_tournament_id uuid, p_division text, p_team_name text, p_captain_name text,
  p_contact_number text, p_payment_method text, p_payment_ref_no text, p_screenshot_path text, p_players jsonb
) returns text language plpgsql set search_path = '' as $$
declare
  t public.tournaments;
  v_team uuid;
  v_code text;
  v_ref text := upper(regexp_replace(coalesce(p_payment_ref_no, ''), '\s', '', 'g'));
  v_cash boolean := coalesce(p_payment_method = 'Cash', false);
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
     or (not p_waitlist and not v_cash and (length(v_ref) < 4 or p_payment_method is null or coalesce(p_screenshot_path, '') = '')) then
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
    case when not p_waitlist then p_payment_method end, case when not p_waitlist and not v_cash then v_ref end,
    case when not p_waitlist and not v_cash then p_screenshot_path end, case when p_waitlist then 'WAITLISTED' else 'PENDING' end)
  returning id into v_team;

  insert into public.team_players (team_id, player_name, jersey_number, position)
  select v_team, trim(x.player_name), x.jersey_number, x.position
  from jsonb_to_recordset(p_players) as x(player_name text, jersey_number int, position text);

  return v_code;
end $$;

-- As in 15_waitlist.sql, and it also takes cash.
create or replace function public.resubmit_payment(
  p_code text, p_contact text, p_method text, p_ref_no text, p_screenshot_path text
) returns text language plpgsql security definer set search_path = '' as $$
declare
  t public.teams;
  v_ref text := upper(regexp_replace(coalesce(p_ref_no, ''), '\s', '', 'g'));
  v_cash boolean := coalesce(p_method = 'Cash', false);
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
  if not v_cash and (length(v_ref) < 4 or coalesce(p_method, '') not in ('GCash', 'Maya', 'Bank')
     or coalesce(p_screenshot_path, '') !~ '^[0-9a-f-]{36}\.(png|jpg|webp)$') then
    raise exception 'Add your payment method, reference number and screenshot.';
  end if;

  update public.teams set payment_method = p_method, payment_ref_no = case when not v_cash then v_ref end,
    screenshot_url = case when not v_cash then p_screenshot_path end, payment_status = 'PENDING', offer_expires_at = null
  where id = t.id;
  delete from public.payment_fix_attempts where team_id = t.id;
  return 'OK';
end $$;

-- The cash a team still has to hand over, or null when there is none.
create or replace function public.cash_due(p_code text)
returns numeric language sql stable security definer set search_path = '' as $$
  select tr.registration_fee
  from public.teams t join public.tournaments tr on tr.id = t.tournament_id
  where t.tracking_code = upper(trim(p_code)) and t.payment_status = 'PENDING' and t.payment_method = 'Cash';
$$;

revoke execute on function public.create_team(boolean, uuid, text, text, text, text, text, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.cash_due(text) to anon, authenticated;

notify pgrst, 'reload schema';
