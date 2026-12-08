# Supabase setup

1. Create or open the existing RKWO Supabase project.
2. Open SQL Editor.
3. Apply these migrations in order:
   - `supabase/migrations/20261204000100_community_website.sql`
   - `supabase/migrations/20261204000200_fundraising_foundation.sql`
   - `supabase/migrations/20261204000300_fundraising_payment_reconciliation.sql`
4. Copy the project URL and service-role key into `apps/api/.env`.
5. Keep the service-role key on the API server only. Never expose it in browser code or commit it to Git.

The migrations create private donor, blood request, fundraising campaign, donor profile, treasury, donation, expense, approval and audit tables. RLS is enabled and direct `anon`/`authenticated` table access is revoked. The NestJS API uses the service-role key only after server-side validation and admin authorization.

No local PostgreSQL or Docker installation is required.
