# RKWO fundraising — end-to-end Sepolia test guide

This release is a testnet-only fundraising implementation. It uses direct ERC-20 USDC transfers from a donor wallet to the verified RKWO Safe. The NestJS API independently verifies the transaction against the official Sepolia USDC contract before it records a donation. No API-held private key is used to receive or move funds.

## 0. Prerequisitesi

- Node.js 22 and pnpm 10.
- Existing RKWO Supabase project and the community migration already applied.
- Three separate wallet addresses controlled by the organization for a 2-of-3 Safe.
- MetaMask (or another injected EVM wallet) for donor testing.
- A read-only Ethereum Sepolia RPC URL from a provider.

## 1. Install and configure

```powershell
pnpm install
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.local.example apps/web/.env.local
```

Fill `apps/api/.env` with the existing Supabase URL and service-role key, the allowlisted admin emails, and `SEPOLIA_RPC_URL`. Keep the service-role key only in the API environment. The RPC URL is read-only; the API does not need a wallet private key.

In Supabase Authentication → Users, create and verify three distinct accounts:

- one ordinary admin account to create campaigns and submit expense requests;
- one Super Admin account;
- one Finance Manager account.

Set `ADMIN_EMAILS` to all three addresses. Set `SUPER_ADMIN_EMAILS` and `FINANCE_MANAGER_EMAILS` to their corresponding single addresses. The two approval roles must use different accounts. Do not share passwords.

## 2. Apply database migrations

Run these files in Supabase Dashboard → SQL Editor in this exact order:

1. `supabase/migrations/20261204000100_community_website.sql` (skip if already applied)
2. `supabase/migrations/20261204000200_fundraising_foundation.sql`
3. `supabase/migrations/20261204000300_fundraising_payment_reconciliation.sql`

No Docker or local PostgreSQL is required.

## 3. Create the 2-of-3 Sepolia Safe

1. Open [Safe](https://app.safe.global/) and select Ethereum Sepolia.
2. Create a Safe with the organization's three distinct owner addresses and threshold `2`.
3. Fund each owner account with a small amount of Sepolia ETH for test-network gas, if required by the Safe creation flow.
4. Copy the deployed Safe contract address and the three public owner addresses.
5. Never paste seed phrases or private keys into RKWO, ChatGPT, Supabase or the API.

In the RKWO admin portal → Fundraising → Treasury Wallet, save the Safe address and the three owner addresses. Click **Verify on Sepolia**. The API reads `getOwners()` and `getThreshold()` from the deployed contract and only activates the Safe if the live on-chain values match the submitted 3 owners and 2-of-3 threshold.

## 4. Create and publish a campaign

1. Sign in at `http://localhost:3000/admin` with the ordinary admin account.
2. Open Fundraising → New campaign.
3. Create a test campaign, for example `RKWO Test Medical Campaign` / `rkwo-test-medical`.
4. Set status to `active` and save it.
5. Open `http://localhost:3000/donate` in another browser tab.

## 5. Get test tokens and make a donation

- Add Ethereum Sepolia to the donor wallet (chain ID `11155111`).
- Get test ETH from a Sepolia ETH faucet for gas.
- Get Sepolia USDC from Circle's official faucet: `https://faucet.circle.com/`.
- The official Ethereum Sepolia USDC contract is `0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238` (6 decimals). The app pins this address in the backend and does not accept a token address from the browser.
- At `/donate`, choose the active campaign, connect the wallet, choose a small amount such as `1` USDC and select anonymous or optional donor details.
- Click Donate and approve the ERC-20 transfer in the wallet. The transfer goes directly to the verified RKWO Safe.
- The API checks the Sepolia chain, successful transaction receipt, official USDC Transfer event, sender, recipient Safe, amount and confirmation count. A duplicate transaction log cannot be recorded twice.
- The donor page displays the Etherscan testnet transaction link after successful verification.

Sepolia tokens are test tokens and have no real monetary value. Never test with mainnet assets. The donor wallet address and amount are public on the blockchain; optional name and email stay off-chain in Supabase.

## 6. Verify the admin record

Refresh Admin → Fundraising. The donation should appear with campaign, USDC amount, sender wallet, transaction hash, network and confirmed status. Donor contact fields are visible only to authorized admins. Anonymous donations create an anonymous donor record with no name or email.

## 7. Test fund utilization and two-person approvals

1. Sign in with the ordinary admin account and create an expense request (for example `Medical supplies`, `10 USDC`, `onchain_usdc`). It remains pending.
2. Sign out and sign in with the Super Admin account. Approve or reject the request.
3. Sign out and sign in with the Finance Manager account. Submit the second decision.
4. The request becomes `approved` only when both roles have approved. Any rejection makes it `rejected`.
5. The requester cannot approve their own expense. Each account can submit only one decision per expense.
6. Once both approvals are complete, mark the expense paid. For `onchain_usdc`, enter the outgoing Safe transaction hash and recipient; the API verifies the exact official USDC transfer from the Safe. For bank/cash/other, enter the bank reference or voucher number.

The app does not execute treasury payments. For an on-chain expense, first create and execute the outgoing USDC transfer inside Safe with two of the three owners, then reconcile its transaction hash in RKWO. For off-chain payments, enter the external bank/voucher reference. The API only marks paid after the matching proof/reference is supplied.

## 8. Run local checks

```powershell
pnpm typecheck
pnpm test
pnpm build
pnpm contracts:compile
pnpm contracts:test
```

## Important limitations

- Only Sepolia is enabled in the donation API. Ethereum mainnet treasury registration and payment processing are blocked.
- The test donation path sends USDC directly to the Safe; it does not deploy a custom donation contract. ERC-20 transfer logs are the payment proof.
- The optional `RKWOTransparencyRegistry` contract anchors opaque hashes only; it must be deployed with `SAFE_TREASURY_ADDRESS` as owner. It is not needed to accept or verify USDC donations.
- Expenses are tracked and approved in Supabase. Safe execution and automatic outgoing-payment reconciliation are not part of this test release.
- Production use requires an independent smart-contract/security review, operational key-recovery procedures, legal/compliance review for Pakistan and donor privacy policy, monitoring/alerting, backups and rate limiting.
