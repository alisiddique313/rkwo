# RKWO fundraising test release — readiness notes

## Included for Sepolia testing
- Public RKWO website and blood support forms.
- Secure Supabase Auth admin portal.
- Fundraising campaign management and public donation page.
- Wallet connection and direct Sepolia USDC transfer to the verified RKWO Safe.
- Server-side validation of Sepolia chain, successful receipt, pinned Circle USDC contract, Transfer event, sender, Safe recipient, amount and confirmations.
- Optional/anonymous donor profiles stored privately in Supabase.
- Campaign donation totals and printable transaction receipt.
- 2-of-3 Safe on-chain owner/threshold verification.
- Fund expense requests with separate Super Admin and Finance Manager approvals.
- Payment reconciliation: exact outgoing USDC transfer from Safe, or external bank/cash reference.
- Append-only fundraising audit records.

## Test-only limitations
- Ethereum mainnet is disabled; Sepolia tokens have no monetary value.
- No API-held signing key or automated treasury payout exists. Donors sign their own incoming transfers; two Safe owners sign treasury outflows.
- Optional transparency registry is a hash-anchor contract, not a donation custody contract.
- Automated email delivery and full organization-wide RBAC are not included.

## Before any production/mainnet use
- Independent application and smart-contract security review.
- Safe owner identity verification, key custody and recovery plan, signer succession and emergency procedure.
- Legal/compliance review for accepting digital assets in Pakistan and applicable donor, AML/sanctions, accounting and tax obligations.
- Published donor privacy notice, consent, retention and deletion policy.
- API rate limiting, CAPTCHA/abuse protection, monitoring, alerting, incident response and tested backups.
- Reproducible dependency install, typecheck, tests, production build, migration rehearsal and end-to-end test.
- Explicit organizational approval to enable mainnet; mainnet code path remains blocked until a separate reviewed release.
