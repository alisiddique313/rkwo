-- Allow a single treasury wallet (1-of-1) instead of requiring Safe 2-of-3.

alter table public.treasury_wallets
  drop constraint if exists treasury_wallets_signature_threshold_check;

alter table public.treasury_wallets
  drop constraint if exists treasury_wallets_wallet_type_check;

alter table public.treasury_wallets
  drop constraint if exists treasury_wallets_check;

alter table public.treasury_wallets
  drop constraint if exists treasury_wallets_owner_addresses_check;

alter table public.treasury_wallets
  drop constraint if exists treasury_wallets_owner_addresses_check1;

alter table public.treasury_wallets
  add constraint treasury_wallets_signature_threshold_check
  check (signature_threshold >= 1 and signature_threshold <= 3);

alter table public.treasury_wallets
  add constraint treasury_wallets_wallet_type_check
  check (wallet_type in ('safe_multisig', 'eoa'));

alter table public.treasury_wallets
  add constraint treasury_wallets_owners_count_check
  check (
    cardinality(owner_addresses) >= 1
    and cardinality(owner_addresses) <= 3
    and array_position(owner_addresses, null) is null
  );

alter table public.treasury_wallets
  alter column signature_threshold set default 1;

alter table public.treasury_wallets
  alter column wallet_type set default 'eoa';
