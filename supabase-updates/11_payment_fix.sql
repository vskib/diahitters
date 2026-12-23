-- FIXING A REJECTED PAYMENT
-- Paste this whole file into the Supabase SQL Editor and run it. Safe to run again; it keeps your data.

-- Wrong phone numbers entered for a team, so nobody can keep guessing. Nobody can read this table from the site.
create table if not exists public.payment_fix_attempts (
  team_id uuid not null references public.teams(id) on delete cascade,
  tried_at timestamptz not null default now()
);
create index if not exists payment_fix_attempts_idx on public.payment_fix_attempts(team_id, tried_at);
alter table public.payment_fix_attempts enable row level security;
revoke all on public.payment_fix_attempts from anon, authenticated;

-- Compares phone numbers however they were typed: +63 917 123 4567 is the same as 0917-123-4567.
create or replace function public.phone_key(p_phone text)
returns text language sql immutable set search_path = '' as $$
  select nullif(right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10), '');
$$;

-- Why a rejected team can't send a new payment now, or null when it can.
create or replace function public.payment_fix_problem(p_team uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when tr.status not in ('OPEN', 'CLOSED') or (now() at time zone 'Asia/Manila')::date > tr.date
      then 'This tournament has already started, so the payment can no longer be changed.'
    when (select count(*) from public.teams o where o.tournament_id = t.tournament_id and o.division = t.division
            and o.payment_status <> 'REJECTED') >= tr.max_teams_per_division
      then 'This division filled up after the payment was rejected. Contact the organizers before sending money.'
  end
  from public.teams t join public.tournaments tr on tr.id = t.tournament_id
  where t.id = p_team;
$$;
revoke execute on function public.payment_fix_problem(uuid) from public, anon, authenticated;

-- What the status page needs to show the form. Empty unless the team was rejected.
create or replace function public.payment_fix_info(p_code text)
returns table (fee numeric, problem text)
language sql stable security definer set search_path = '' as $$
  select tr.registration_fee, public.payment_fix_problem(t.id)
  from public.teams t join public.tournaments tr on tr.id = t.tournament_id
  where t.tracking_code = upper(trim(p_code)) and t.payment_status = 'REJECTED';
$$;

-- Replaces a rejected payment and sends the team back for review. The code and roster stay the same.
-- Returns OK, WRONG_DETAILS or TOO_MANY: an error would undo the count of wrong attempts.
-- Another team's reference number raises unique_violation (23505).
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
  -- Same order as register_team: the tournament first, so two teams can't take the last spot.
  perform 1 from public.tournaments where id = t.tournament_id for update;
  select * into t from public.teams where id = t.id for update;
  if t.payment_status is distinct from 'REJECTED' then
    raise exception 'This registration has no rejected payment to fix.';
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

  -- The old reason stays, so the reviewer can see what had to be fixed. Approving clears it.
  update public.teams set payment_method = p_method, payment_ref_no = v_ref,
    screenshot_url = p_screenshot_path, payment_status = 'PENDING'
  where id = t.id;
  delete from public.payment_fix_attempts where team_id = t.id;
  return 'OK';
end $$;

grant execute on function public.payment_fix_info(text),
  public.resubmit_payment(text, text, text, text, text) to anon, authenticated;

-- Makes the change visible to the site straight away.
notify pgrst, 'reload schema';
