# RKWO — Community Welfare Website

A professional public-facing website for RKWO, a community-focused welfare organization in Gilgit-Baltistan, Pakistan. This release includes the public RKWO website, blood donor and blood request intake, a secure admin portal, and an end-to-end Ethereum Sepolia USDC fundraising test flow with campaign management, on-chain transfer verification, private/anonymous donor records, a 2-of-3 Safe treasury check, expense requests and dual-role approvals.

## Technology

- pnpm workspaces monorepo
- Web: Next.js App Router, React, TypeScript, Material UI dependencies and responsive custom styling
- API: NestJS, TypeScript, Zod validation, Swagger
- Database: Supabase-hosted PostgreSQL, accessed with SQL migrations
- No Prisma, no Docker and no locally installed PostgreSQL required
- Ethereum Sepolia testnet integration uses ethers v6 and the official Circle Sepolia USDC token; Ethereum mainnet is disabled

## Included now

- Professional responsive RKWO landing page
- About, community programs, blood services, volunteer and contact sections
- Blood donor registration form
- Blood support request form
- Secure admin portal at `/admin` with Supabase Auth sign-in
- Fundraising dashboard, campaign management, donor records, treasury verification and expense approvals
- Public test donation page at `/donate` using MetaMask/injected wallets and Sepolia USDC
- Server-side Sepolia transaction verification against the pinned official USDC contract and active 2-of-3 Safe treasury
- Admin overview, private donor/request lists, donor verification and request status management
- API-side admin email allowlist; no public admin registration
- NestJS API endpoints for both forms
- Supabase SQL migration with validation constraints, indexes and RLS enabled
- Private donor and patient contact information; no public table access

## Not enabled for production

- Ethereum mainnet donations and real-value payments
- Automated Safe transaction proposals/execution initiated from RKWO (outgoing payments must be created and signed in Safe, then reconciled in RKWO)
- Production audit anchoring workflow and fully automated receipts/email delivery
- Full organization-wide RBAC beyond the configured Super Admin and Finance Manager fundraising approvals
- Public donor search (donor contact details must never be publicly exposed)

## Requirements

- Node.js 20.11+ (Node 22 recommended)
- pnpm 10
- A Supabase project

No Docker or local PostgreSQL installation is needed.

## Setup

1. Extract this project and open its root folder in a terminal.
2. Install dependencies:

   ```bash
   pnpm install
   ```

3. Copy `apps/api/.env.example` to `apps/api/.env` and fill in `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `API_PORT`, `WEB_ORIGIN` and `ADMIN_EMAILS`. The API loads this file automatically. `ADMIN_EMAILS` is a comma-separated allowlist of verified Supabase Auth email addresses.
4. Copy `apps/web/.env.local.example` to `apps/web/.env.local` and set `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or Supabase publishable key). These are public client settings; never put the service-role key in the web environment.
5. In Supabase Dashboard → Authentication → Users, create verified admin accounts manually and configure `ADMIN_EMAILS`. For expense approvals, configure separate Super Admin and Finance Manager accounts in `SUPER_ADMIN_EMAILS` and `FINANCE_MANAGER_EMAILS`. Do not enable public sign-up for the admin portal.
6. In Supabase Dashboard, open **SQL Editor** and run all three migrations in order:

   `supabase/migrations/20261204000100_community_website.sql`

   `supabase/migrations/20261204000200_fundraising_foundation.sql`

   `supabase/migrations/20261204000300_fundraising_payment_reconciliation.sql`

7. Start both applications:

   ```bash
   pnpm dev
   ```

8. Open the website at `http://localhost:3000`. API Swagger docs are at `http://localhost:4000/api/docs`.

## Admin portal

- Open `http://localhost:3000/admin`.
- Sign in with a manually created, email-verified Supabase Auth user.
- The API verifies the Supabase access token and checks the email against `ADMIN_EMAILS` on every admin request.
- Only the API uses the service-role key to read and update private records. The browser uses only the Supabase anon/publishable key.
- Admin endpoints return personal contact details; protect admin accounts with strong passwords and MFA in Supabase Auth. Do not share administrator credentials.

## Supabase security

The SQL migration enables Row Level Security on donor registrations and blood requests and revokes table access from `anon` and `authenticated`. The NestJS API writes using the Supabase service-role key, which bypasses RLS. Keep that key only in the API server environment. Never add it to a `NEXT_PUBLIC_` variable or commit it to Git.

The public website does not publish donor names, phone numbers or patient details. The fundraising donation page exposes only public campaign details and the public Safe address. Private donor details remain in Supabase. Fundraising approval roles are assigned server-side by `SUPER_ADMIN_EMAILS` and `FINANCE_MANAGER_EMAILS`; this is not yet full organization-wide RBAC.

## Important operational notes

- The blood support form is a contact/request intake channel, not an emergency dispatch service or guarantee that a matching donor is available. The UI tells users to contact a hospital for life-threatening emergencies.
- Email address and organization contact details are placeholders until RKWO confirms official contact information.
- Add hosting provider environment variables before deployment. Configure the exact production website origin in `WEB_ORIGIN`.
- Apply the SQL migration to the intended Supabase project before accepting real registrations.
- Run `pnpm typecheck`, `pnpm test` and `pnpm build` before production deployment. These checks must be performed in your environment after dependency installation.

## Blockchain fundraising test environment

The `/donate` page supports test donations by transferring official Sepolia USDC directly from a donor wallet to the verified RKWO Safe. The NestJS API verifies the chain ID, receipt status, USDC contract, Transfer event, sender, treasury recipient, amount and confirmations before saving the donation. The Safe must be a deployed 2-of-3 contract whose owners and threshold are checked on-chain. Expense requests require separate Super Admin and Finance Manager approvals. Mainnet is disabled.

Follow `docs/END-TO-END-TESTING.md` for complete setup, Safe creation, Circle test USDC faucet, test donation and approval walkthrough. See `docs/SECURITY-CHECKLIST.md` before any production consideration.
