-- RKWO Phase 1: fundraising foundation (no live payment processing in this phase).
-- Apply in Supabase SQL Editor after 20261204000100_community_website.sql.
-- Private donor data and administrative records are accessed only by the trusted Supabase Edge Function service role.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.fundraising_campaigns (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 3 and 120),
  description text not null default '' check (char_length(description) <= 5000),
  category text not null default 'general' check (category in ('general','education','medical','food','emergency','blood_support','other')),
  goal_amount numeric(20,6) check (goal_amount is null or goal_amount > 0),
  currency text not null default 'USDC' check (currency = 'USDC'),
  status text not null default 'draft' check (status in ('draft','active','paused','completed','archived')),
  restricted_use boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create table if not exists public.donor_profiles (
  id uuid primary key default gen_random_uuid(),
  display_name text check (display_name is null or char_length(display_name) between 1 and 120),
  email text check (email is null or (char_length(email) <= 254 and position('@' in email) > 1)),
  email_normalized text generated always as (case when email is null then null else lower(trim(email)) end) stored,
  is_anonymous boolean not null default false,
  consent_to_contact boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (is_anonymous = false or (display_name is null and email is null))
);

create index if not exists donor_profiles_email_idx on public.donor_profiles(email_normalized) where email_normalized is not null;

create table if not exists public.treasury_wallets (
  id uuid primary key default gen_random_uuid(),
  network text not null check (network in ('ethereum-sepolia','ethereum-mainnet')),
  chain_id bigint not null check ((network = 'ethereum-sepolia' and chain_id = 11155111) or (network = 'ethereum-mainnet' and chain_id = 1)),
  wallet_address text not null check (wallet_address ~ '^0x[a-fA-F0-9]{40}$'),
  wallet_type text not null default 'safe_multisig' check (wallet_type = 'safe_multisig'),
  verification_status text not null default 'pending' check (verification_status in ('pending','verified','rejected')),
  signature_threshold smallint not null default 2 check (signature_threshold = 2),
  owner_addresses text[] not null,
  is_active boolean not null default false check (is_active = false or verification_status = 'verified'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (cardinality(owner_addresses) = 3),
  check (array_position(owner_addresses, null) is null)
);

create unique index if not exists treasury_wallets_network_address_idx on public.treasury_wallets(network, lower(wallet_address));
create unique index if not exists treasury_wallets_one_active_per_network_idx on public.treasury_wallets(network) where is_active;

create table if not exists public.blockchain_donations (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.fundraising_campaigns(id) on delete restrict,
  donor_id uuid references public.donor_profiles(id) on delete set null,
  network text not null check (network in ('ethereum-sepolia','ethereum-mainnet')),
  chain_id bigint not null check ((network = 'ethereum-sepolia' and chain_id = 11155111) or (network = 'ethereum-mainnet' and chain_id = 1)),
  token_symbol text not null default 'USDC' check (token_symbol = 'USDC'),
  token_contract_address text not null check (token_contract_address ~ '^0x[a-fA-F0-9]{40}$'),
  tx_hash text not null check (tx_hash ~ '^0x[a-fA-F0-9]{64}$'),
  log_index integer not null check (log_index >= 0),
  block_number bigint not null check (block_number > 0),
  donor_wallet_address text not null check (donor_wallet_address ~ '^0x[a-fA-F0-9]{40}$'),
  treasury_wallet_address text not null check (treasury_wallet_address ~ '^0x[a-fA-F0-9]{40}$'),
  amount numeric(30,6) not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending','confirmed','failed','reorged')),
  confirmation_count integer not null default 0 check (confirmation_count >= 0),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(network, tx_hash, log_index)
);

create index if not exists blockchain_donations_campaign_status_idx on public.blockchain_donations(campaign_id, status, created_at desc);
create index if not exists blockchain_donations_tx_idx on public.blockchain_donations(tx_hash);

create table if not exists public.fund_allocations (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.fundraising_campaigns(id) on delete restrict,
  amount numeric(20,6) not null check (amount > 0),
  currency text not null default 'USDC' check (currency = 'USDC'),
  purpose text not null check (char_length(purpose) between 3 and 500),
  allocated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.fund_expenses (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid references public.fundraising_campaigns(id) on delete restrict,
  amount numeric(20,6) not null check (amount > 0),
  currency text not null default 'USDC' check (currency in ('USDC','PKR')),
  category text not null check (char_length(category) between 2 and 80),
  purpose text not null check (char_length(purpose) between 3 and 1000),
  payment_method text not null check (payment_method in ('onchain_usdc','bank_transfer','cash','other')),
  payment_tx_hash text check (payment_tx_hash is null or payment_tx_hash ~ '^0x[a-fA-F0-9]{64}$'),
  receipt_path text,
  status text not null default 'pending' check (status in ('pending','approved','rejected','paid','cancelled')),
  requested_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.expense_approvals (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.fund_expenses(id) on delete restrict,
  approver_id uuid not null references auth.users(id) on delete restrict,
  approver_role text not null check (approver_role in ('SUPER_ADMIN','FINANCE_MANAGER')),
  decision text not null check (decision in ('approved','rejected')),
  note text check (note is null or char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  unique(expense_id, approver_id)
);

create table if not exists public.fund_audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (char_length(action) between 2 and 100),
  entity_type text not null check (char_length(entity_type) between 2 and 80),
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- updated_at triggers
 drop trigger if exists fundraising_campaigns_updated_at on public.fundraising_campaigns;
 create trigger fundraising_campaigns_updated_at before update on public.fundraising_campaigns for each row execute function public.set_updated_at();
 drop trigger if exists donor_profiles_updated_at on public.donor_profiles;
 create trigger donor_profiles_updated_at before update on public.donor_profiles for each row execute function public.set_updated_at();
 drop trigger if exists treasury_wallets_updated_at on public.treasury_wallets;
 create trigger treasury_wallets_updated_at before update on public.treasury_wallets for each row execute function public.set_updated_at();
 drop trigger if exists blockchain_donations_updated_at on public.blockchain_donations;
 create trigger blockchain_donations_updated_at before update on public.blockchain_donations for each row execute function public.set_updated_at();
 drop trigger if exists fund_expenses_updated_at on public.fund_expenses;
 create trigger fund_expenses_updated_at before update on public.fund_expenses for each row execute function public.set_updated_at();

-- Every fundraising table is private. The Supabase Edge Function performs admin checks and uses service_role.
do $$
declare t text;
begin
  foreach t in array array['fundraising_campaigns','donor_profiles','treasury_wallets','blockchain_donations','fund_allocations','fund_expenses','expense_approvals','fund_audit_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant all on table public.%I to service_role', t);
  end loop;
end $$;

-- The audit table is append-only for the API role too: no update/delete grants.
revoke update, delete, truncate on table public.fund_audit_logs from service_role;

grant usage, select on sequence public.fund_audit_logs_id_seq to service_role;
