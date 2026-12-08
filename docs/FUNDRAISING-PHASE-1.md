# RKWO Fundraising implementation

The initial Phase 1 foundation has been extended into an end-to-end Sepolia test implementation. For the complete current scope and exact setup steps, follow [`END-TO-END-TESTING.md`](./END-TO-END-TESTING.md).

## Current testable scope

- Public `/donate` page with injected wallet connection and Sepolia USDC transfer.
- Public campaign listing for active campaigns only.
- Admin creation and publication of campaigns.
- On-chain Safe 2-of-3 owner/threshold verification before accepting donations.
- Server-side verification of successful Sepolia receipts and official USDC `Transfer` logs.
- Anonymous or optional donor name/email stored privately in Supabase.
- Campaign totals, verified donations and printable transaction receipt.
- Expense requests, separate Super Admin + Finance Manager approval, and payment reconciliation.
- On-chain expense reconciliation checks the exact USDC transfer from the Safe; off-chain expense reconciliation requires a payment reference.
- Audit log entries for campaign, treasury and expense actions.

## Network restriction

The application is Sepolia-only. Mainnet is disabled. Sepolia test tokens have no real monetary value. No seed phrase or private key is required by the API; the backend uses a read-only Sepolia RPC endpoint. Donors sign transfers in their own wallets. Treasury outflows are signed by the organization's 2-of-3 Safe.

## Required migrations

Apply in Supabase SQL Editor, in order:

1. `20261204000100_community_website.sql`
2. `20261204000200_fundraising_foundation.sql`
3. `20261204000300_fundraising_payment_reconciliation.sql`

## Production gate

This test release is not a production security certification. Before mainnet: independent smart-contract and application security review, Safe recovery/key custody plan, monitoring and alerting, backups, abuse/rate limiting, donor privacy/legal review for Pakistan, operational approval and a documented incident response plan are required.
