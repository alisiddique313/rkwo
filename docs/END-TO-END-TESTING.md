# End-to-end testing

## Setup

Follow `SUPABASE-ONLY-MIGRATION.md`, deploy the Edge Function, configure the public web environment, and create the three staff Auth users.

## Tests

1. Submit a blood donor registration and blood request from the public site; verify rows appear in Supabase.
2. Sign in as Admin; confirm overview, donor list, request list, review-status changes and request-status changes work.
3. Create a campaign, activate it, and confirm it appears on `/donate`.
4. Create a Sepolia Safe with three organization-controlled owners and threshold 2. Save its public addresses and verify it through the admin portal.
5. Obtain Sepolia ETH and official Sepolia USDC from Circle's faucet. Make a small test donation and confirm the backend verifies the official token contract, transfer recipient, sender, receipt, confirmations and duplicate protection.
6. Create an expense as Admin. Approve it once as Super Admin and once as Finance Manager using distinct accounts. Confirm the status changes to approved only after both approvals.
7. For on-chain expenses, execute a Safe USDC transfer and submit its hash and recipient. For off-chain expenses, submit the bank/voucher reference. Confirm payment reconciliation and audit records.
8. Try unauthorized direct reads of private tables with anon/authenticated keys; they must be denied. Try admin Edge Function requests without a valid JWT or with a `USER` profile; they must be denied.

Do not use real funds. Sepolia tokens have no monetary value. Do not enable mainnet until independent security, legal and organizational review is complete.
