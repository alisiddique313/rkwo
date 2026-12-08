-- RKWO fundraising Phase 4/5: payment reconciliation fields for approved expenses.
-- Apply after 20261204000200_fundraising_foundation.sql.

alter table public.fund_expenses
  add column if not exists payment_recipient_address text,
  add column if not exists payment_reference text,
  add column if not exists paid_by uuid references auth.users(id) on delete set null,
  add column if not exists paid_at timestamptz;

alter table public.fund_expenses drop constraint if exists fund_expenses_payment_recipient_address_check;
alter table public.fund_expenses
  add constraint fund_expenses_payment_recipient_address_check
  check (payment_recipient_address is null or payment_recipient_address ~ '^0x[a-fA-F0-9]{40}$');

alter table public.fund_expenses drop constraint if exists fund_expenses_payment_reference_length_check;
alter table public.fund_expenses
  add constraint fund_expenses_payment_reference_length_check
  check (payment_reference is null or char_length(payment_reference) <= 300);

create index if not exists fund_expenses_status_paid_idx on public.fund_expenses(status,paid_at desc);

create unique index if not exists fund_expenses_payment_tx_hash_unique_idx
  on public.fund_expenses(payment_tx_hash)
  where payment_tx_hash is not null;
