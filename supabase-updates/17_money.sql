-- MONEY REPORT
-- Run 15_waitlist.sql first. Then paste this whole file into the Supabase SQL Editor and run it.
-- Safe to run again; it keeps your data.

-- Refunds and expenses. Fees come from approved teams.
create table if not exists public.money_entries (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  kind text not null check (kind in ('REFUND', 'EXPENSE')),
  amount numeric(10,2) not null check (amount > 0),
  note text not null check (char_length(trim(note)) between 1 and 120),
  team_id uuid references public.teams(id) on delete set null,
  spent_on date not null default (now() at time zone 'Asia/Manila')::date,
  created_at timestamptz not null default now()
);
create index if not exists money_entries_tournament_idx on public.money_entries(tournament_id);
create index if not exists money_entries_team_idx on public.money_entries(team_id);
alter table public.money_entries enable row level security;
drop policy if exists money_entries_admin on public.money_entries;
create policy money_entries_admin on public.money_entries for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke all on public.money_entries from anon;
grant select, insert, update, delete on public.money_entries to authenticated;

-- What each team paid, saved on approval so that a later price change doesn't alter it.
alter table public.teams add column if not exists fee_amount numeric(10,2);

create or replace function public.save_fee()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.payment_status <> 'APPROVED' then
    if tg_op = 'UPDATE' and old.payment_status = 'APPROVED'
       and exists (select 1 from public.money_entries where team_id = new.id and kind = 'REFUND') then
      raise exception 'This team has a refund in the money report. Remove the refund first.';
    end if;
    new.fee_amount := null;
  elsif tg_op = 'INSERT' or old.payment_status <> 'APPROVED' then
    select registration_fee into new.fee_amount from public.tournaments where id = new.tournament_id;
  end if;
  return new;
end $$;
drop trigger if exists teams_save_fee on public.teams;
create trigger teams_save_fee before insert or update of payment_status on public.teams
  for each row execute function public.save_fee();

-- Teams approved before this file was first run count at the fee their tournament has now.
update public.teams t set fee_amount = tr.registration_fee
from public.tournaments tr where tr.id = t.tournament_id and t.payment_status = 'APPROVED' and t.fee_amount is null;

-- Makes the change visible to the site straight away.
notify pgrst, 'reload schema';
