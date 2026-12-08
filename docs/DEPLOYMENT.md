# Deployment

- Deploy `apps/web` as a Next.js app. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- Deploy `supabase/functions/rkwo-api` using Supabase CLI. Set server secrets in Supabase Edge Functions settings.
- Apply all database migrations in order.
- Do not deploy the removed `apps/api` NestJS service.
- Keep mainnet donation and treasury operations disabled. The supplied fundraising flow is Sepolia testnet only.

See `docs/SUPABASE-ONLY-MIGRATION.md` for exact commands.
