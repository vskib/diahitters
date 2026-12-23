-- ANNOUNCEMENTS
-- Paste this whole file into the Supabase SQL Editor and run it. Safe to run again; it keeps your data.

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  message text not null check (char_length(trim(message)) between 1 and 200),
  created_at timestamptz not null default now()
);

alter table public.announcements enable row level security;

drop policy if exists announcements_read on public.announcements;
drop policy if exists announcements_admin on public.announcements;
create policy announcements_read on public.announcements for select using (true);
create policy announcements_admin on public.announcements for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

revoke all on public.announcements from anon;
grant select on public.announcements to anon;
grant select, insert, update, delete on public.announcements to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'announcements') then
    alter publication supabase_realtime add table public.announcements;
  end if;
end $$;

-- Makes the change visible to the site straight away.
notify pgrst, 'reload schema';
