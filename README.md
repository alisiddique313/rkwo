# RKWO Community & Fundraising Platform

RKWO public website and private administration portal for Gilgit-Baltistan, Pakistan.

## Architecture

- Frontend: Next.js App Router, React, TypeScript, MUI, TanStack Query.
- Backend: Supabase PostgreSQL, Supabase Auth, Row Level Security, Supabase Edge Functions and Supabase Storage.
- Blockchain test environment: Ethereum Sepolia, official Circle Sepolia USDC, RKWO-controlled Safe 2-of-3 multisig.
- No NestJS API, Docker, or locally hosted PostgreSQL is required.

## Included modules

- Public RKWO website and blood donor / emergency blood request forms.
- Supabase Auth admin login and role-based access (`ADMIN`, `SUPER_ADMIN`, `FINANCE_MANAGER`).
- Blood donor and request management.
- Fundraising campaigns, anonymous/identified donations, donation verification, Safe treasury verification, expense requests, two-role approvals, payment reconciliation and audit history.
- Solidity transparency registry source and Hardhat project.

## Quick start

1. Create or select a Supabase project.
2. Apply migrations 001, 002, 003, then `20261208000100_supabase_backend_roles.sql` in the SQL Editor.
3. Create the three Auth users in Supabase Dashboard → Authentication → Users. The role migration maps the example emails to their roles. Passwords are set in Supabase Auth, not SQL.
4. Configure Edge Function secrets and deploy `rkwo-api` by following [Supabase-only migration and deployment](docs/SUPABASE-ONLY-MIGRATION.md).
5. Copy `apps/web/.env.local.example` to `apps/web/.env.local` and fill the Supabase project URL and anon/publishable key.
6. Run `pnpm install` then `pnpm dev`.

Local URLs: public website `http://localhost:3000`, admin `http://localhost:3000/admin`, donations `http://localhost:3000/donate`. No local API port 4000 is used.

## Critical security notes

- Never expose `SUPABASE_SERVICE_ROLE_KEY`, RPC provider secrets, wallet private keys or seed phrases in browser code, `.env.local`, GitHub, or chat. Store backend secrets only in Supabase Edge Function secrets. Rotate any credentials previously exposed.
- Public donations remain Sepolia-only. Testnet tokens have no real monetary value. Mainnet activation is not included.
- Complete the end-to-end and security checklists before production use.

## Documentation

- [Supabase-only migration](docs/SUPABASE-ONLY-MIGRATION.md)
- [End-to-end test plan](docs/END-TO-END-TESTING.md)
- [Security checklist](docs/SECURITY-CHECKLIST.md)
- [Deployment](docs/DEPLOYMENT.md)
