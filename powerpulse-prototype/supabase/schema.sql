-- Run this in Supabase SQL Editor.
-- Auth users remain managed by Supabase Auth; this table stores app profile data.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  is_from_kosovo boolean not null,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, is_from_kosovo)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce((new.raw_user_meta_data->>'is_from_kosovo')::boolean, false)
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    is_from_kosovo = excluded.is_from_kosovo;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create table if not exists public.appliances (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  wattage numeric not null,
  is_on boolean not null default false,
  category text,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.usage_sessions (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  appliance_id text not null,
  appliance_name text not null,
  power_w numeric not null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  segments jsonb not null default '[]'::jsonb,
  total_kwh numeric not null,
  cost_eur numeric not null,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.appliances enable row level security;
alter table public.usage_sessions enable row level security;

drop policy if exists "Users manage their appliances" on public.appliances;
create policy "Users manage their appliances" on public.appliances
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage their usage sessions" on public.usage_sessions;
create policy "Users manage their usage sessions" on public.usage_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
