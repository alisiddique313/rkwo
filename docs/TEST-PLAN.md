# RKWO test plan

## Automated/local checks
- [ ] `pnpm install` completes on Node.js 22 and pnpm 10.
- [ ] `pnpm typecheck` passes.
- [ ] `pnpm test` passes.
- [ ] `pnpm build` passes.
- [ ] `pnpm contracts:compile` and `pnpm contracts:test` pass.

## Supabase
- [ ] Apply community, fundraising foundation and payment reconciliation migrations in order.
- [ ] RLS blocks anon/authenticated direct reads and writes on private fundraising tables.
- [ ] API service role can insert/select records; audit log remains append-only.

## Donation flow
- [ ] Public page lists active campaigns only.
- [ ] Treasury is not shown as ready until a deployed Safe passes on-chain 2-of-3 owner verification.
- [ ] Donor can connect wallet on Sepolia and transfer official Sepolia USDC to the Safe.
- [ ] API rejects wrong chain, failed receipt, wrong token, wrong sender/recipient, unconfirmed transaction and duplicate transfer log.
- [ ] Anonymous donation saves no donor name/email; identified donation stores only optional details in Supabase.
- [ ] Confirmed donation updates campaign totals and appears in admin dashboard with Etherscan testnet proof.

## Fund utilization
- [ ] Ordinary admin can create a pending expense.
- [ ] Requester cannot approve own expense.
- [ ] Super Admin and Finance Manager are distinct roles and both must approve.
- [ ] A rejection prevents approval; duplicate approval from same user is rejected.
- [ ] On-chain expense can only be marked paid after verifying exact USDC transfer from Safe to recipient.
- [ ] Off-chain expense requires a bank/voucher/payment reference before marking paid.
- [ ] Paid expenses update utilized and available USDC totals.

## Production safety
- [ ] Mainnet donation/treasury config is rejected.
- [ ] Service-role key is absent from browser bundle.
- [ ] Rate limiting, privacy notice, monitoring and backups are reviewed before launch.
