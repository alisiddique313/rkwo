-- The previous migration added a 1..3 owners check but left the old
-- exactly-3 owners constraint in place. Drop the old one.

alter table public.treasury_wallets
  drop constraint if exists treasury_wallets_owner_addresses_check;

alter table public.treasury_wallets
  drop constraint if exists treasury_wallets_owner_addresses_check1;
