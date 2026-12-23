-- =====================================================================
--  DIAMOND HITTERS - individual awards (MVP, Best Setter and so on)
--  Run SUPABASE_SCHEMA.sql first, then paste this file into the SQL Editor
--  and run it. Safe to run again.
-- =====================================================================

create table if not exists public.awards (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  division text not null,
  title text not null check (char_length(trim(title)) between 1 and 60),
  player_name text not null check (char_length(trim(player_name)) between 1 and 80),
  team_id uuid references public.teams(id) on delete set null,
  team_name text,
  created_at timestamptz not null default now(),
  unique (tournament_id, division, title)
);

alter table public.awards enable row level security;

drop policy if exists awards_read on public.awards;
drop policy if exists awards_admin on public.awards;
create policy awards_read on public.awards for select using (true);
create policy awards_admin on public.awards for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

revoke all on public.awards from anon;
grant select on public.awards to anon;
grant select, insert, update, delete on public.awards to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'awards') then
    alter publication supabase_realtime add table public.awards;
  end if;
end $$;

-- Makes the new table visible to the site straight away.
notify pgrst, 'reload schema';
