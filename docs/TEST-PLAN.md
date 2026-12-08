# RKWO test plan

## Automated/local checks
- [ ] `pnpm install` completes on Node.js 22 and pnpm 10.
- [ ] `pnpm typecheck` passes.
- [ ] `pnpm test` passes.
- [ ] `pnpm build` passes.
- [ ] `pnpm contracts:compile` and `pnpm contracts:test` pass.

## Supabase backend
- [ ] Apply all four SQL migrations in timestamp order.
- [ ] Auth signup trigger creates a `profiles` row and assigns known staff roles.
- [ ] Admin Edge Function calls require a verified JWT and active role profile.
- [ ] RLS blocks anon/authenticated direct reads and writes on private operational tables.
- [ ] Edge Function service role can perform intended operations.

## Community forms
- [ ] Public blood donor registration validates input and inserts a private row.
- [ ] Public blood request validates input and inserts a private row.
- [ ] Admin can list records and update donor/request status.

## Donation flow
- [ ] Public page lists active campaigns only.
- [ ] Treasury is not ready until deployed Safe passes live 2-of-3 owner verification.
- [ ] Donor can connect wallet on Sepolia and transfer official Sepolia USDC to Safe.
- [ ] Edge Function rejects wrong chain, failed receipt, wrong token, wrong sender/recipient, insufficient confirmations and duplicate transaction.
- [ ] Anonymous donation stores no donor name/email; identified donation stores optional details off-chain.
- [ ] Confirmed donation updates campaign totals and appears in admin dashboard.

## Fund utilization
- [ ] Admin can create a pending expense.
- [ ] Requester cannot approve own expense.
- [ ] Super Admin and Finance Manager are distinct roles and both must approve.
- [ ] Rejection prevents approval; duplicate decision from same user is rejected.
- [ ] On-chain expense can be marked paid only after exact Safe USDC transfer verification.
- [ ] Off-chain expense requires a payment reference.
- [ ] Paid expenses update utilized and available USDC totals.

## Production safety
- [ ] Mainnet donation/treasury configuration remains disabled.
- [ ] Service-role key is absent from browser bundle.
- [ ] Public form rate limiting/CAPTCHA, privacy notice, monitoring and backups are reviewed before launch.
