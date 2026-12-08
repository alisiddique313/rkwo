# RKWO Supabase-only backend — readiness notes

## Included in this ZIP
- Next.js public website and admin portal.
- Supabase PostgreSQL, Auth, RLS and `rkwo-api` Edge Function backend; NestJS API removed from the project.
- Profiles and role checks for Admin, Super Admin and Finance Manager.
- Blood donor and blood request flows.
- Fundraising campaigns, anonymous/identified donations, Sepolia USDC verification, 2-of-3 Safe verification, expenses, dual approvals, payment reconciliation and audit records.
- Solidity transparency registry source.

## Not yet production verified
- The Edge Function has not been deployed to the user's Supabase project.
- SQL migrations have not been applied to the user's live database by this ZIP build.
- Full dependency install, Next.js production build, Deno typecheck, browser tests and live Sepolia tests were not run in this environment.
- Public forms need rate limiting/CAPTCHA and privacy/retention policies before production exposure.
- Mainnet remains disabled. Sepolia tokens have no real monetary value.

## Before production
- Apply migrations to staging and verify all data relationships.
- Deploy Edge Function with secrets stored in Supabase only.
- Complete the full end-to-end and security checklists.
- Obtain independent application and smart-contract security review.
- Verify Safe owner identity, key custody, recovery, signer succession and emergency procedure.
- Complete legal/compliance review for accepting digital assets in Pakistan and applicable donor, AML/sanctions, accounting and tax obligations.
- Add monitoring, alerting, incident response and tested backups.
- Require explicit organizational approval before any separate mainnet release.
