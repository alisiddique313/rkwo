# Supabase setup

Use Supabase hosted PostgreSQL/Auth/Storage. No local PostgreSQL or Docker is needed.

1. Apply migrations `20261204000100`, `20261204000200`, `20261204000300`, and `20261208000100` in order.
2. Create staff accounts in Supabase Authentication → Users. Use verified email accounts and set passwords there. The last migration maps the sample RKWO emails to roles.
3. Configure Edge Function secrets: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SEPOLIA_RPC_URL`, `SEPOLIA_MIN_CONFIRMATIONS`.
4. Deploy `supabase/functions/rkwo-api`.
5. Frontend uses only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Never expose the service-role key.

The Edge Function validates admin JWTs with Supabase Auth and checks `profiles.role`. Private tables remain inaccessible to browser roles.
