-- MY TEAM PAGE
-- Paste this whole file into the Supabase SQL Editor and run it. Safe to run again; it keeps your data.

-- What a team sees with its tracking code. Codes are short enough to guess, so there are
-- no phone numbers, player names or payment details here.
create or replace function public.my_team(p_code text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'code', t.tracking_code, 'team_id', t.id, 'team_name', t.team_name, 'division', t.division,
    'tournament_id', t.tournament_id, 'payment_status', t.payment_status, 'rejection_reason', t.rejection_reason,
    'player_count', (select count(*) from public.team_players p where p.team_id = t.id),
    'arrived', to_jsonb(t) ->> 'arrived_at' is not null,
    -- These two stay empty until 15_waitlist.sql has been run.
    'offer_expires_at', to_jsonb(t) ->> 'offer_expires_at',
    'waitlist_position', case when t.payment_status = 'WAITLISTED' then (
      select count(*) from public.teams o where o.tournament_id = t.tournament_id and o.division = t.division
        and o.payment_status = 'WAITLISTED' and (o.created_at, o.id) <= (t.created_at, t.id)) end)
  from public.teams t where t.tracking_code = upper(trim(p_code));
$$;
grant execute on function public.my_team(text) to anon, authenticated;

-- Makes the change visible to the site straight away.
notify pgrst, 'reload schema';
