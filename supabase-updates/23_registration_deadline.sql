-- REGISTRATION CLOSES BY ITSELF
-- Run 20_shuffle_registration.sql first. Then paste this whole file into the Supabase SQL Editor and run it.
-- Safe to run again; it keeps your data.

-- Without a closing date, registration ends after the tournament's date. This covers teams, waitlists and
-- shuffle players. Admins can still add people themselves.
create or replace function public.check_registration_deadline()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() and exists (
    select 1 from public.tournaments where id = new.tournament_id
      and (now() at time zone 'Asia/Manila')::date > coalesce(registration_closes, date)
  ) then
    raise exception 'Registration for this tournament is closed.';
  end if;
  return new;
end $$;

drop trigger if exists teams_deadline on public.teams;
create trigger teams_deadline before insert on public.teams
  for each row execute function public.check_registration_deadline();
drop trigger if exists shuffle_registrations_deadline on public.shuffle_registrations;
create trigger shuffle_registrations_deadline before insert on public.shuffle_registrations
  for each row execute function public.check_registration_deadline();

notify pgrst, 'reload schema';
