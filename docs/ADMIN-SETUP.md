# RKWO Admin Portal Setup

## 1. Create the first administrator

1. Open the RKWO Supabase project.
2. Go to **Authentication → Users → Add user**.
3. Create an account using the administrator's real organizational email and a strong password.
4. Ensure the email is confirmed/verified.
5. Do not expose public administrator sign-up.

## 2. Configure the API

Copy `apps/api/.env.example` to `apps/api/.env` and set:

```env
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
ADMIN_EMAILS=admin@example.com
```

`ADMIN_EMAILS` must contain the exact verified email created above. Multiple emails can be separated by commas. Keep the service-role key only in this API `.env` and your backend hosting secret store.

## 3. Configure the web app

Copy `apps/web/.env.local.example` to `apps/web/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
```

The anon/publishable key is intended for browser use. Never use the service-role key in a `NEXT_PUBLIC_` variable.

## 4. Apply database migration

Run `supabase/migrations/20261204000100_community_website.sql` in the Supabase SQL Editor.

## 5. Start

From the repository root:

```powershell
pnpm install
pnpm dev
```

- Public website: http://localhost:3000
- Admin portal: http://localhost:3000/admin
- API Swagger: http://localhost:4000/api/docs
- API health: http://localhost:4000/api/health (Supabase check: http://localhost:4000/api/health/supabase)

## Security model

The admin page has no public sign-up. The API validates every admin bearer token with Supabase Auth, requires a verified email, and checks that email against the server-side `ADMIN_EMAILS` allowlist. Database queries and mutations use the service-role key on the API only. RLS remains enabled and `anon`/`authenticated` table access remains revoked.

Use MFA for administrator accounts. This initial admin portal has a single allowlist-based admin tier, not the complete multi-role RBAC system. It does not yet include audit-log export, password reset UI, rate limiting/CAPTCHA, or donor dispatch/matching.
