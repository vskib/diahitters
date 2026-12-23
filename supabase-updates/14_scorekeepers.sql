-- SCOREKEEPER ACCOUNTS
-- Run 13_sets.sql first. Then paste this whole file into the Supabase SQL Editor and run it.
-- Safe to run again; it keeps your data.

create table if not exists public.scorekeepers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
-- No policies: the site reaches this table only through the functions below.
alter table public.scorekeepers enable row level security;
revoke all on public.scorekeepers from anon, authenticated;

-- 'admin', 'scorekeeper', or null for anyone else.
create or replace function public.my_role()
returns text language sql stable security definer set search_path = '' as $$
  select case
    when public.is_admin() then 'admin'
    when exists (select 1 from public.scorekeepers where user_id = auth.uid()) then 'scorekeeper'
  end;
$$;

create or replace function public.assert_can_score()
returns void language plpgsql stable set search_path = '' as $$
begin
  if public.my_role() is null then raise exception 'Only organizers and scorekeepers can keep score.'; end if;
end $$;

-- Scorekeepers can't write to the matches table, so these check the role themselves and then act for them.
alter function public.start_match(uuid, boolean) security definer;
alter function public.bump_score(uuid, text, int) security definer;
alter function public.finish_match(uuid) security definer;
alter function public.undo_set(uuid) security definer;
alter function public.reopen_match(uuid) security definer;

create or replace function public.list_scorekeepers()
returns table (user_id uuid, email text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  return query select s.user_id, u.email::text, s.created_at
    from public.scorekeepers s join auth.users u on u.id = s.user_id order by u.email;
end $$;

create or replace function public.add_scorekeeper(p_email text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  perform public.assert_admin();
  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then
    raise exception 'No account uses that email. Create it in Supabase under Authentication > Users, then add it here.';
  end if;
  if exists (select 1 from public.admins where user_id = v_user) then
    raise exception 'That account is an admin, so it can already keep score.';
  end if;
  insert into public.scorekeepers (user_id) values (v_user) on conflict do nothing;
end $$;

create or replace function public.remove_scorekeeper(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  delete from public.scorekeepers where user_id = p_user;
end $$;

grant execute on function public.my_role(), public.list_scorekeepers(), public.add_scorekeeper(text),
  public.remove_scorekeeper(uuid) to authenticated;

-- Makes the change visible to the site straight away.
notify pgrst, 'reload schema';
