-- RKWO public website: blood donor registrations and emergency blood requests.
-- Personal contact details are private and must never be exposed through public APIs.

create extension if not exists pgcrypto;

create table if not exists public.blood_donor_registrations (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 100),
  phone text not null check (char_length(phone) between 7 and 30),
  blood_group text not null check (blood_group in ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  district text not null check (char_length(district) between 2 and 100),
  availability text not null default 'available' check (availability in ('available','limited','unavailable')),
  review_status text not null default 'pending' check (review_status in ('pending','verified','declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.blood_requests (
  id uuid primary key default gen_random_uuid(),
  contact_name text not null check (char_length(contact_name) between 2 and 100),
  phone text not null check (char_length(phone) between 7 and 30),
  blood_group text not null check (blood_group in ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  units integer not null check (units between 1 and 20),
  location text not null check (char_length(location) between 3 and 180),
  urgency text not null default 'urgent' check (urgency in ('urgent','today','scheduled')),
  status text not null default 'new' check (status in ('new','in_progress','fulfilled','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists blood_donor_group_district_idx on public.blood_donor_registrations (blood_group, district);
create index if not exists blood_requests_status_created_idx on public.blood_requests (status, created_at desc);

alter table public.blood_donor_registrations enable row level security;
alter table public.blood_requests enable row level security;

-- No anon/authenticated table access. The trusted Supabase Edge Function uses the service-role key,
-- which must remain secret and only be configured in the API hosting environment.
revoke all on table public.blood_donor_registrations from anon, authenticated;
revoke all on table public.blood_requests from anon, authenticated;
grant all on table public.blood_donor_registrations to service_role;
grant all on table public.blood_requests to service_role;
