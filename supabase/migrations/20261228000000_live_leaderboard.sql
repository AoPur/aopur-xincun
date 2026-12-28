create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  has_red_square boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Profiles are publicly readable" on public.profiles;
create policy "Profiles are publicly readable"
  on public.profiles for select
  to anon, authenticated
  using (true);

grant select on public.profiles to anon, authenticated;

create table if not exists public.problem_solves (
  user_id uuid not null references public.profiles (id) on delete cascade,
  problem_id integer not null,
  solved_at timestamptz not null default now(),
  primary key (user_id, problem_id)
);

alter table public.problem_solves enable row level security;

drop policy if exists "Problem solves are publicly readable" on public.problem_solves;
create policy "Problem solves are publicly readable"
  on public.problem_solves for select
  to anon, authenticated
  using (true);

grant select on public.problem_solves to anon, authenticated;

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_username text;
begin
  new_username := coalesce(
    nullif(new.raw_user_meta_data ->> 'username', ''),
    '新手-' || left(new.id::text, 8)
  );

  insert into public.profiles (id, username, has_red_square)
  values (
    new.id,
    new_username,
    lower(coalesce(new.email, '')) = '121237193@qq.com'
  )
  on conflict (id) do update
    set has_red_square = excluded.has_red_square;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

insert into public.profiles (id, username, has_red_square)
select
  u.id,
  coalesce(
    nullif(u.raw_user_meta_data ->> 'username', ''),
    '新手-' || left(u.id::text, 8)
  ),
  lower(coalesce(u.email, '')) = '121237193@qq.com'
from auth.users as u
on conflict (id) do update
  set has_red_square = excluded.has_red_square;

create or replace view public.leaderboard
with (security_invoker = true)
as
select
  p.id as user_id,
  p.username,
  p.has_red_square,
  count(s.problem_id)::integer as solved_count
from public.profiles as p
left join public.problem_solves as s on s.user_id = p.id
group by p.id, p.username, p.has_red_square;

grant select on public.leaderboard to anon, authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'profiles'
  ) then
    alter publication supabase_realtime add table public.profiles;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'problem_solves'
  ) then
    alter publication supabase_realtime add table public.problem_solves;
  end if;
end;
$$;
