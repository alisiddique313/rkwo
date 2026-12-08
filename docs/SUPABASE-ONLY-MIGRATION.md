# RKWO Supabase-only backend migration

The NestJS API has been removed from this project. The Next.js frontend now calls the `rkwo-api` Supabase Edge Function. Supabase PostgreSQL remains the system of record; Supabase Auth handles sign-in; `profiles.role` provides server-checked roles; RLS remains enabled on private tables. The Edge Function holds the service-role key and Sepolia RPC configuration.

## 1. Apply migrations

In Supabase SQL Editor, apply the existing migrations in order if not already applied:

1. `20261204000100_community_website.sql`
2. `20261204000200_fundraising_foundation.sql`
3. `20261204000300_fundraising_payment_reconciliation.sql`
4. `20261208000100_supabase_backend_roles.sql`

Migration 004 creates `profiles`, creates profiles for new Auth users, backfills existing Auth users, and assigns the three example emails their roles when those Auth users exist. If your real admin emails differ, edit the three role update statements before running the migration or update `profiles.role` for the correct user IDs in SQL Editor.

## 2. Configure Edge Function secrets

In Supabase Dashboard → Edge Functions → Secrets, set:

- `SUPABASE_URL` = project URL
- `SUPABASE_SERVICE_ROLE_KEY` = current service-role/secret key (server-side only)
- `SEPOLIA_RPC_URL` = your Sepolia RPC endpoint
- `SEPOLIA_MIN_CONFIRMATIONS` = `1` for test only; choose a stronger value after review

Never put the service-role key or RPC provider secret in `apps/web/.env.local`, browser code, GitHub, or chat. Rotate any key previously exposed.

## 3. Deploy Edge Function

Install the Supabase CLI and authenticate, link the project, then deploy:

```powershell
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy rkwo-api --no-verify-jwt
```

`verify_jwt=false` is intentional because public blood forms and donation verification do not require a logged-in user. Protected admin routes independently validate the bearer token using Supabase Auth and check `profiles.role` on every request. Do not remove this validation.

## 4. Configure the Next.js frontend

Copy `apps/web/.env.local.example` to `apps/web/.env.local` and set the public project URL and anon/publishable key. The browser uses only the public key.

```powershell
Copy-Item apps/web/.env.local.example apps/web/.env.local
pnpm install
pnpm dev
```

Open `http://localhost:3000`, `/admin`, and `/donate`. The old NestJS API port 4000 is no longer used.

## 5. Create Auth users and assign roles

Create users in Supabase Dashboard → Authentication → Users. Set their passwords there. Then apply migration 004 after the accounts exist, or assign roles manually in SQL Editor using their exact emails:

```sql
update public.profiles set role='ADMIN' where lower(email)='admin@rkwo.org';
update public.profiles set role='SUPER_ADMIN' where lower(email)='superadmin@rkwo.org';
update public.profiles set role='FINANCE_MANAGER' where lower(email)='finance@rkwo.org';
```

The three approver/requester accounts should be distinct. A requester cannot approve their own expense.

## Security and test limitations

- This migration uses the service-role key only inside the Edge Function.
- Private donor and fundraising tables remain inaccessible directly to anon/authenticated clients; the Edge Function is the only application gateway in this ZIP.
- Public blood form endpoints have input validation but should receive CAPTCHA/rate-limiting before public production exposure.
- Sepolia donation and Safe verification still require live RPC credentials and an actual test Safe; no mainnet functionality is enabled.
- Run SQL migrations on a staging project first, back up production data, deploy the Edge Function, and complete `docs/END-TO-END-TESTING.md` before decommissioning any previously deployed NestJS service.
- The Edge Function source is delivered but has not been deployed to your Supabase project or tested against your live credentials.
