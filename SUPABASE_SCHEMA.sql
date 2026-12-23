-- =====================================================================
--  DIAMOND HITTERS - Supabase schema
--  Paste the whole file into the SQL Editor and run it.
--  Safe to run again, and safe to run over the first version of this file.
--
--  AFTER RUNNING: make yourself an admin (see the last lines of this file).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- TABLES
-- ---------------------------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  date date,
  venue text,
  divisions text[] not null default '{Mens,Womens,Mixed}',
  max_teams_per_division int not null default 16,
  registration_fee numeric(10,2) not null default 0,
  format text not null default 'Single Elimination'
    check (format in ('Single Elimination','Double Elimination','Round Robin + Knockout')),
  status text not null default 'OPEN'
    check (status in ('OPEN','CLOSED','ONGOING','COMPLETED')),
  created_at timestamptz not null default now()
);
alter table public.tournaments add column if not exists end_date date;
alter table public.tournaments add column if not exists registration_closes date;

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  tracking_code text unique not null,
  team_name text not null,
  division text not null,
  captain_name text not null,
  contact_number text not null,
  payment_method text not null check (payment_method in ('GCash','Maya','Bank')),
  payment_ref_no text unique not null,
  screenshot_url text,  -- path inside the private payment-screenshots bucket
  payment_status text not null default 'PENDING'
    check (payment_status in ('PENDING','APPROVED','REJECTED')),
  rejection_reason text,
  created_at timestamptz not null default now()
);
create index if not exists teams_tournament_idx on public.teams(tournament_id, division);
create index if not exists teams_status_idx on public.teams(payment_status);

create table if not exists public.team_players (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  player_name text not null,
  jersey_number int,
  position text check (position in ('Setter','Outside','Middle','Opposite','Libero'))
);
create index if not exists team_players_team_idx on public.team_players(team_id);

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  division text not null,
  round_name text not null,
  court_number int,
  team_a_id uuid references public.teams(id) on delete set null,
  team_b_id uuid references public.teams(id) on delete set null,
  score_a int not null default 0,
  score_b int not null default 0,
  winner_id uuid references public.teams(id) on delete set null,
  status text not null default 'SCHEDULED' check (status in ('SCHEDULED','LIVE','FINISHED')),
  scheduled_at timestamptz
);
-- Where the winner (and, in double elimination, the loser) goes next.
alter table public.matches add column if not exists round_order int not null default 0;
alter table public.matches add column if not exists slot_index int not null default 0;
alter table public.matches add column if not exists next_match_id uuid references public.matches(id) on delete set null;
alter table public.matches add column if not exists next_slot text check (next_slot in ('A','B'));
alter table public.matches add column if not exists loser_next_match_id uuid references public.matches(id) on delete set null;
alter table public.matches add column if not exists loser_next_slot text check (loser_next_slot in ('A','B'));
alter table public.matches add column if not exists seed_a int;
alter table public.matches add column if not exists seed_b int;
create index if not exists matches_tournament_idx on public.matches(tournament_id, division);

create table if not exists public.shuffle_players (
  id uuid primary key default gen_random_uuid(),
  player_name text not null,
  position text check (position in ('Setter','Outside','Middle','Opposite','Libero')),
  skill_tier text not null check (skill_tier in ('A','B','C')),
  checked_in boolean not null default true,
  wins int not null default 0,
  points_for int not null default 0,
  points_against int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.shuffle_players add column if not exists games_played int not null default 0;

-- ---------------------------------------------------------------------
-- WHO IS AN ADMIN
-- ---------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------
-- ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.admins          enable row level security;
alter table public.tournaments     enable row level security;
alter table public.teams           enable row level security;
alter table public.team_players    enable row level security;
alter table public.matches         enable row level security;
alter table public.shuffle_players enable row level security;

-- Remove every earlier policy on these tables, whatever it was called.
do $$
declare p record;
begin
  for p in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('admins','tournaments','teams','team_players','matches','shuffle_players')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

create policy tournaments_read  on public.tournaments for select using (true);
create policy tournaments_admin on public.tournaments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- The public sees approved teams only, and never their phone number,
-- payment reference or tracking code (column grants below).
create policy teams_read_approved on public.teams for select to anon
  using (payment_status = 'APPROVED');
create policy teams_admin on public.teams for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke all on public.teams from anon;
grant select (id, tournament_id, team_name, division, payment_status) on public.teams to anon;

create policy team_players_admin on public.team_players for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy matches_read  on public.matches for select using (true);
create policy matches_admin on public.matches for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy shuffle_read on public.shuffle_players for select using (true);
create policy shuffle_join on public.shuffle_players for insert
  with check (games_played = 0 and wins = 0 and points_for = 0 and points_against = 0);
create policy shuffle_admin on public.shuffle_players for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- PUBLIC FUNCTIONS
-- ---------------------------------------------------------------------
drop trigger if exists teams_tracking_code on public.teams;
drop function if exists public.generate_tracking_code();

-- Registers a team and its roster in one step and returns the tracking code.
-- A reused payment reference raises unique_violation (23505).
create or replace function public.register_team(
  p_tournament_id uuid, p_division text, p_team_name text, p_captain_name text,
  p_contact_number text, p_payment_method text, p_payment_ref_no text,
  p_screenshot_path text, p_players jsonb
) returns text language plpgsql security definer set search_path = '' as $$
declare
  t public.tournaments;
  v_team uuid;
  v_code text;
  v_ref text := upper(regexp_replace(coalesce(p_payment_ref_no, ''), '\s', '', 'g'));
  v_tries int := 0;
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
     or trim(coalesce(p_contact_number, '')) = '' or length(v_ref) < 4
     or coalesce(p_screenshot_path, '') = '' then
    raise exception 'Please complete every required field.';
  end if;
  if p_players is null or jsonb_typeof(p_players) <> 'array'
     or jsonb_array_length(p_players) not between 6 and 20 then
    raise exception 'A roster needs between 6 and 20 players.';
  end if;
  if (select count(*) from public.teams
      where tournament_id = t.id and division = p_division
        and payment_status <> 'REJECTED') >= t.max_teams_per_division then
    raise exception 'This division is already full.';
  end if;

  loop
    v_tries := v_tries + 1;
    v_code := 'DH-' || case when v_tries <= 20
      then (1000 + floor(random() * 9000))::int::text
      else (100000 + floor(random() * 900000))::int::text end;
    exit when not exists (select 1 from public.teams where tracking_code = v_code);
  end loop;

  insert into public.teams (tournament_id, tracking_code, team_name, division, captain_name,
    contact_number, payment_method, payment_ref_no, screenshot_url)
  values (t.id, v_code, trim(p_team_name), p_division, trim(p_captain_name),
    trim(p_contact_number), p_payment_method, v_ref, p_screenshot_path)
  returning id into v_team;

  insert into public.team_players (team_id, player_name, jersey_number, position)
  select v_team, trim(x.player_name), x.jersey_number, x.position
  from jsonb_to_recordset(p_players) as x(player_name text, jersey_number int, position text);

  return v_code;
end $$;

-- Status lookup. Codes are short enough to guess, so no contact or payment details.
create or replace function public.registration_status(p_code text)
returns table (team_name text, division text, tournament_name text, payment_status text,
               rejection_reason text, created_at timestamptz, player_count bigint)
language sql stable security definer set search_path = '' as $$
  select t.team_name, t.division, tr.name, t.payment_status, t.rejection_reason, t.created_at,
         (select count(*) from public.team_players p where p.team_id = t.id)
  from public.teams t join public.tournaments tr on tr.id = t.tournament_id
  where t.tracking_code = upper(trim(p_code));
$$;

create or replace function public.set_shuffle_checkin(p_player uuid, p_checked_in boolean)
returns void language sql security definer set search_path = '' as $$
  update public.shuffle_players set checked_in = p_checked_in where id = p_player;
$$;

-- ---------------------------------------------------------------------
-- ADMIN FUNCTIONS
-- ---------------------------------------------------------------------
create or replace function public.assert_admin()
returns void language plpgsql stable set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
end $$;

-- Swaps in a freshly generated bracket for one division, all or nothing.
create or replace function public.replace_matches(
  p_tournament_id uuid, p_division text, p_matches jsonb, p_keep_pools boolean default false
) returns void language plpgsql set search_path = '' as $$
begin
  perform public.assert_admin();
  delete from public.matches
  where tournament_id = p_tournament_id and division = p_division
    and not (p_keep_pools and round_name like 'Pool %');
  insert into public.matches (id, tournament_id, division, round_name, round_order, slot_index,
    court_number, scheduled_at, team_a_id, team_b_id, seed_a, seed_b,
    next_match_id, next_slot, loser_next_match_id, loser_next_slot)
  select x.id, p_tournament_id, p_division, x.round_name, x.round_order, x.slot_index,
    x.court_number, x.scheduled_at, x.team_a_id, x.team_b_id, x.seed_a, x.seed_b,
    x.next_match_id, x.next_slot, x.loser_next_match_id, x.loser_next_slot
  from jsonb_to_recordset(p_matches) as x(id uuid, round_name text, round_order int, slot_index int,
    court_number int, scheduled_at timestamptz, team_a_id uuid, team_b_id uuid,
    seed_a int, seed_b int, next_match_id uuid, next_slot text, loser_next_match_id uuid, loser_next_slot text);
end $$;

create or replace function public.bump_score(p_match uuid, p_slot text, p_delta int)
returns void language plpgsql set search_path = '' as $$
begin
  perform public.assert_admin();
  update public.matches set
    score_a = case when p_slot = 'A' then greatest(0, score_a + p_delta) else score_a end,
    score_b = case when p_slot = 'B' then greatest(0, score_b + p_delta) else score_b end
  where id = p_match and status = 'LIVE';
end $$;

create or replace function public.place_team(p_match uuid, p_slot text, p_team uuid)
returns void language plpgsql set search_path = '' as $$
begin
  perform public.assert_admin();
  update public.matches set
    team_a_id = case when p_slot = 'A' then p_team else team_a_id end,
    team_b_id = case when p_slot = 'B' then p_team else team_b_id end
  where id = p_match;
end $$;

-- Marks the higher score as winner and moves teams to their next match.
create or replace function public.finish_match(p_match uuid)
returns void language plpgsql set search_path = '' as $$
declare m public.matches; w uuid; l uuid;
begin
  perform public.assert_admin();
  select * into m from public.matches where id = p_match for update;
  if m.status = 'FINISHED' then return; end if;
  if m.team_a_id is null or m.team_b_id is null then
    raise exception 'Both teams must be known before a match can finish.';
  end if;
  if m.score_a = m.score_b then raise exception 'The score is tied, so there is no winner yet.'; end if;
  if m.score_a > m.score_b then w := m.team_a_id; l := m.team_b_id;
  else w := m.team_b_id; l := m.team_a_id; end if;
  update public.matches set status = 'FINISHED', winner_id = w where id = p_match;
  if m.next_match_id is not null then
    perform public.place_team(m.next_match_id, m.next_slot, w);
  end if;
  if m.loser_next_match_id is not null then
    perform public.place_team(m.loser_next_match_id, m.loser_next_slot, l);
  end if;
end $$;

-- Undoes finish_match, unless a following match has already started.
create or replace function public.reopen_match(p_match uuid)
returns void language plpgsql set search_path = '' as $$
declare m public.matches;
begin
  perform public.assert_admin();
  select * into m from public.matches where id = p_match for update;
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
  update public.matches set status = 'LIVE', winner_id = null where id = p_match;
end $$;

create or replace function public.record_shuffle_game(
  p_team_a uuid[], p_team_b uuid[], p_score_a int, p_score_b int
) returns void language plpgsql set search_path = '' as $$
begin
  perform public.assert_admin();
  if p_score_a = p_score_b or least(p_score_a, p_score_b) < 0 then
    raise exception 'Enter a final score with a winner.';
  end if;
  update public.shuffle_players set
    games_played = games_played + 1, wins = wins + (p_score_a > p_score_b)::int,
    points_for = points_for + p_score_a, points_against = points_against + p_score_b
  where id = any (p_team_a);
  update public.shuffle_players set
    games_played = games_played + 1, wins = wins + (p_score_b > p_score_a)::int,
    points_for = points_for + p_score_b, points_against = points_against + p_score_a
  where id = any (p_team_b);
end $$;

-- ---------------------------------------------------------------------
-- API ACCESS (the policies above still decide which rows are allowed)
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.tournaments, public.matches, public.shuffle_players to anon;
grant insert on public.shuffle_players to anon;
grant select, insert, update, delete on public.tournaments, public.teams, public.team_players,
  public.matches, public.shuffle_players to authenticated;
grant execute on all functions in schema public to anon, authenticated;

-- ---------------------------------------------------------------------
-- REALTIME
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['tournaments','teams','matches','shuffle_players'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- STORAGE: private bucket. Anyone can upload a receipt, only admins can view one.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-screenshots', 'payment-screenshots', false, 5242880,
        array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public = false,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists payment_screens_insert on storage.objects;
drop policy if exists payment_screens_select on storage.objects;
drop policy if exists payment_screens_admin  on storage.objects;
create policy payment_screens_insert on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'payment-screenshots');
create policy payment_screens_admin on storage.objects for all to authenticated
  using (bucket_id = 'payment-screenshots' and public.is_admin())
  with check (bucket_id = 'payment-screenshots' and public.is_admin());

-- The first version stored full public URLs; keep only the path.
update public.teams
set screenshot_url = regexp_replace(screenshot_url, '^.*/payment-screenshots/', '')
where screenshot_url like 'http%';

-- =====================================================================
--  MAKE YOURSELF AN ADMIN
--  1. Authentication > Users > Add user (email + password).
--  2. Put that email below, remove the two dashes, and run this statement:
-- =====================================================================
-- insert into public.admins (user_id) select id from auth.users where email = 'you@example.com' on conflict do nothing;
