-- =====================================================================
--  DIAMOND HITTERS - shuffle game: only admins draw teams and mark attendance
--  Run SUPABASE_SCHEMA.sql first, then paste this file into the SQL Editor
--  and run it. Safe to run again.
--
--  If you ever run SUPABASE_SCHEMA.sql again, run this file again after it,
--  because the schema gives visitors the attendance function back.
-- =====================================================================

-- Visitors could mark any player present or absent through this function.
-- The dashboard doesn't need it: admins may already edit players directly.
revoke execute on function public.set_shuffle_checkin(uuid, boolean) from public, anon, authenticated;

-- The current draw, so everyone sees the teams the admin made. Always one row.
-- It holds player ids only, never names.
create table if not exists public.shuffle_draw (
  id int primary key default 1 check (id = 1),
  draw jsonb,
  updated_at timestamptz not null default now()
);

alter table public.shuffle_draw enable row level security;

drop policy if exists shuffle_draw_read on public.shuffle_draw;
drop policy if exists shuffle_draw_admin on public.shuffle_draw;
create policy shuffle_draw_read on public.shuffle_draw for select using (true);
create policy shuffle_draw_admin on public.shuffle_draw for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

revoke all on public.shuffle_draw from anon;
grant select on public.shuffle_draw to anon;
grant select, insert, update, delete on public.shuffle_draw to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'shuffle_draw') then
    alter publication supabase_realtime add table public.shuffle_draw;
  end if;
end $$;

-- Makes the new table visible to the site straight away.
notify pgrst, 'reload schema';
