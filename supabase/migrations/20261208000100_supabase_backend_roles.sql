-- RKWO Supabase-only backend: role profiles and least-privilege access.
-- Apply after migrations 001, 002 and 003.

-- Older projects may already have an unrelated public.profiles (e.g. display_name/currency).
-- Move it aside so role-based profiles can be created cleanly.
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'profiles'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'role'
  ) then
    alter table public.profiles rename to profiles_legacy_pre_roles;
  end if;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  role text not null default 'USER' check (role in ('USER','ADMIN','SUPER_ADMIN','FINANCE_MANAGER')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists profiles_email_lower_idx on public.profiles (lower(email));
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated using (id = auth.uid());

create or replace function public.rkwo_handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id,email,full_name,role)
  values(new.id, coalesce(new.email,''), coalesce(new.raw_user_meta_data->>'full_name',''),
    case lower(coalesce(new.email,'')) when 'admin@rkwo.org' then 'ADMIN' when 'superadmin@rkwo.org' then 'SUPER_ADMIN' when 'finance@rkwo.org' then 'FINANCE_MANAGER' else 'USER' end)
  on conflict (id) do update set email=excluded.email, updated_at=now();
  return new;
end; $$;
revoke all on function public.rkwo_handle_new_user() from public, anon, authenticated;
drop trigger if exists on_auth_user_created_rkwo on auth.users;
create trigger on_auth_user_created_rkwo after insert on auth.users
for each row execute function public.rkwo_handle_new_user();

-- Backfill profiles for existing Supabase Auth accounts.
insert into public.profiles(id,email,full_name,role)
select id, coalesce(email,''), coalesce(raw_user_meta_data->>'full_name',''),
  case lower(coalesce(email,'')) when 'admin@rkwo.org' then 'ADMIN' when 'superadmin@rkwo.org' then 'SUPER_ADMIN' when 'finance@rkwo.org' then 'FINANCE_MANAGER' else 'USER' end
from auth.users on conflict (id) do nothing;

-- Assign roles for the three known RKWO accounts if those Auth users already exist.
update public.profiles set role='ADMIN', updated_at=now() where lower(email)='admin@rkwo.org';
update public.profiles set role='SUPER_ADMIN', updated_at=now() where lower(email)='superadmin@rkwo.org';
update public.profiles set role='FINANCE_MANAGER', updated_at=now() where lower(email)='finance@rkwo.org';

-- No direct client writes to private operational tables. Edge Function uses service_role
-- only after validating the caller's Supabase Auth JWT and profiles.role.
revoke all on public.blood_donor_registrations, public.blood_requests from anon, authenticated;
revoke all on public.fundraising_campaigns, public.donor_profiles, public.treasury_wallets,
  public.blockchain_donations, public.fund_allocations, public.fund_expenses,
  public.expense_approvals, public.fund_audit_logs from anon, authenticated;

-- Edge Function runs with service_role; no service-role key belongs in the browser.
