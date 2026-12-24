-- SHUFFLE GAME REGISTRATION AND PAYMENT
-- Run 17_money.sql first. Then paste this whole file into the Supabase SQL Editor and run it.
-- Safe to run again; it keeps your data.

-- Which game a player belongs to. Players from before this file go to the newest shuffle game.
do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'shuffle_players' and column_name = 'tournament_id') then
    alter table public.shuffle_players
      add column tournament_id uuid references public.tournaments(id) on delete cascade;
    update public.shuffle_players set tournament_id =
      (select id from public.tournaments where type = 'SHUFFLE' order by created_at desc limit 1);
  end if;
end $$;
create index if not exists shuffle_players_tournament_idx on public.shuffle_players(tournament_id);

-- Players now join through register_shuffle_player, so nobody can skip the payment.
drop policy if exists shuffle_join on public.shuffle_players;
revoke insert on public.shuffle_players from anon;

-- A prefix of its own, so it can never be the same as a team's code.
create or replace function public.new_shuffle_code()
returns text language plpgsql volatile security definer set search_path = '' as $$
declare v_code text;
begin
  loop
    v_code := 'SG-' || (100000 + floor(random() * 900000))::int;
    exit when not exists (select 1 from public.shuffle_registrations where tracking_code = v_code);
  end loop;
  return v_code;
end $$;

-- Kept apart from shuffle_players, which everyone can read. Only admins can read this table.
create table if not exists public.shuffle_registrations (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  player_id uuid references public.shuffle_players(id) on delete set null,
  tracking_code text unique not null default public.new_shuffle_code(),
  player_name text not null check (char_length(trim(player_name)) between 1 and 60),
  contact_number text check (char_length(contact_number) <= 20),
  position text not null check (position in ('Setter','Outside','Middle','Opposite','Libero')),
  skill_tier text check (skill_tier in ('A','B','C')),
  payment_method text check (payment_method in ('GCash','Maya','Bank','Cash')),
  payment_ref_no text check (char_length(payment_ref_no) <= 40),
  screenshot_url text,
  payment_status text not null default 'PENDING' check (payment_status in ('PENDING','APPROVED','REJECTED')),
  rejection_reason text,
  fee_amount numeric(10,2),
  created_at timestamptz not null default now(),
  constraint shuffle_payment_given check (payment_method is null or payment_method = 'Cash'
    or (payment_ref_no is not null and screenshot_url is not null))
);
create index if not exists shuffle_registrations_tournament_idx on public.shuffle_registrations(tournament_id);
create index if not exists shuffle_registrations_player_idx on public.shuffle_registrations(player_id);
-- A rejected player registers again, and may use the same receipt.
create unique index if not exists shuffle_registrations_ref_idx on public.shuffle_registrations(payment_ref_no)
  where payment_status <> 'REJECTED';

alter table public.shuffle_registrations enable row level security;
drop policy if exists shuffle_registrations_admin on public.shuffle_registrations;
create policy shuffle_registrations_admin on public.shuffle_registrations for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke all on public.shuffle_registrations from anon;
grant select, insert, update, delete on public.shuffle_registrations to authenticated;

-- Refunds can go to a shuffle player as well as to a team.
alter table public.money_entries add column if not exists shuffle_id uuid
  references public.shuffle_registrations(id) on delete set null;
create index if not exists money_entries_shuffle_idx on public.money_entries(shuffle_id);

-- Approving saves the fee and adds the player to the game. Taking the approval back undoes both.
create or replace function public.shuffle_approval()
returns trigger language plpgsql security definer set search_path = '' as $$
declare t public.tournaments;
begin
  if new.payment_status = 'APPROVED' and (tg_op = 'INSERT' or old.payment_status <> 'APPROVED') then
    select * into t from public.tournaments where id = new.tournament_id;
    new.fee_amount := t.registration_fee;
    -- Someone who hands over cash on game day is there. Everyone else is marked present when they arrive.
    insert into public.shuffle_players (tournament_id, player_name, position, skill_tier, checked_in)
    values (new.tournament_id, trim(new.player_name), new.position, new.skill_tier,
      coalesce(new.payment_method = 'Cash' and t.date <= (now() at time zone 'Asia/Manila')::date, false))
    returning id into new.player_id;
  elsif tg_op = 'UPDATE' and old.payment_status = 'APPROVED' and new.payment_status <> 'APPROVED' then
    if exists (select 1 from public.money_entries where shuffle_id = new.id and kind = 'REFUND') then
      raise exception 'This player has a refund in the money report. Remove the refund first.';
    end if;
    if exists (select 1 from public.shuffle_players where id = old.player_id and games_played > 0) then
      raise exception 'This player has already played, so the payment can no longer be rejected.';
    end if;
    new.fee_amount := null;
    new.player_id := null;
  end if;
  return new;
end $$;
drop trigger if exists shuffle_registrations_approval on public.shuffle_registrations;
create trigger shuffle_registrations_approval before insert or update of payment_status on public.shuffle_registrations
  for each row execute function public.shuffle_approval();

-- A separate trigger, because deleting the player changes the registration's own row.
create or replace function public.shuffle_unapproved()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.shuffle_players where id = old.player_id;
  return null;
end $$;
drop trigger if exists shuffle_registrations_unapproved on public.shuffle_registrations;
create trigger shuffle_registrations_unapproved after update of payment_status on public.shuffle_registrations
  for each row when (old.payment_status = 'APPROVED' and new.payment_status <> 'APPROVED')
  execute function public.shuffle_unapproved();

-- Registers one player and returns the tracking code. A free game needs no payment or approval.
-- Cash waits for an organizer to receive it. A reused payment reference raises unique_violation (23505).
create or replace function public.register_shuffle_player(
  p_tournament_id uuid, p_player_name text, p_contact_number text, p_position text, p_skill_tier text,
  p_payment_method text, p_payment_ref_no text, p_screenshot_path text
) returns text language plpgsql security definer set search_path = '' as $$
declare
  t public.tournaments;
  v_free boolean;
  v_wallet boolean;
  v_ref text := upper(regexp_replace(coalesce(p_payment_ref_no, ''), '\s', '', 'g'));
  v_code text;
begin
  select * into t from public.tournaments where id = p_tournament_id;
  if not found or t.type <> 'SHUFFLE' or t.status <> 'OPEN'
     or (now() at time zone 'Asia/Manila')::date > t.registration_closes then
    raise exception 'Registration for this shuffle game is closed.';
  end if;
  if trim(coalesce(p_player_name, '')) = '' or trim(coalesce(p_contact_number, '')) = ''
     or p_position is null then
    raise exception 'Please complete every required field.';
  end if;

  v_free := coalesce(t.registration_fee, 0) = 0;
  v_wallet := not v_free and coalesce(p_payment_method, '') <> 'Cash';
  if v_wallet then
    if coalesce(p_payment_method, '') not in ('GCash', 'Maya', 'Bank') or length(v_ref) < 4
       or coalesce(p_screenshot_path, '') !~ '^[0-9a-f-]{36}\.(png|jpg|webp)$' then
      raise exception 'Add your payment method, reference number and screenshot.';
    end if;
    if exists (select 1 from public.teams where payment_ref_no = v_ref) then
      raise unique_violation using message = 'That reference number has already been used.';
    end if;
  end if;

  insert into public.shuffle_registrations (tournament_id, player_name, contact_number, position, skill_tier,
    payment_method, payment_ref_no, screenshot_url, payment_status)
  values (t.id, trim(p_player_name), trim(p_contact_number), p_position, p_skill_tier,
    case when not v_free then p_payment_method end, case when v_wallet then v_ref end,
    case when v_wallet then p_screenshot_path end, case when v_free then 'APPROVED' else 'PENDING' end)
  returning tracking_code into v_code;
  return v_code;
end $$;

-- Status lookup. Codes can be guessed, so no phone number, reference number or screenshot.
create or replace function public.shuffle_status(p_code text)
returns table (player_name text, "position" text, tournament_id uuid, tournament_name text, payment_status text,
               rejection_reason text, created_at timestamptz, fee numeric, pays_cash boolean)
language sql stable security definer set search_path = '' as $$
  select r.player_name, r.position, r.tournament_id, t.name, r.payment_status, r.rejection_reason, r.created_at,
         coalesce(r.fee_amount, t.registration_fee), coalesce(r.payment_method = 'Cash', false)
  from public.shuffle_registrations r join public.tournaments t on t.id = r.tournament_id
  where r.tracking_code = upper(trim(p_code));
$$;
grant execute on function public.register_shuffle_player(uuid, text, text, text, text, text, text, text),
  public.shuffle_status(text) to anon, authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
                 and schemaname = 'public' and tablename = 'shuffle_registrations') then
    alter publication supabase_realtime add table public.shuffle_registrations;
  end if;
end $$;

notify pgrst, 'reload schema';
