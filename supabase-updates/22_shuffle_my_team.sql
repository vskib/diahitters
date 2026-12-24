-- SHUFFLE GAME: a player sees their team with their code
-- Run 20_shuffle_registration.sql first. Then paste this whole file into the Supabase SQL Editor and run it.
-- Safe to run again; it keeps your data.

-- Which player in the pool a code belongs to. Empty until the payment is approved.
create or replace function public.shuffle_player(p_code text)
returns uuid language sql stable security definer set search_path = '' as $$
  select player_id from public.shuffle_registrations
  where tracking_code = upper(trim(p_code)) and payment_status = 'APPROVED';
$$;
grant execute on function public.shuffle_player(text) to anon, authenticated;

notify pgrst, 'reload schema';
