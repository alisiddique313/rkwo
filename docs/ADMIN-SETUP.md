# RKWO admin setup

1. Create `admin@rkwo.org`, `superadmin@rkwo.org`, and `finance@rkwo.org` under Supabase Dashboard → Authentication → Users. Set a unique strong password for each account.
2. Apply migration `20261208000100_supabase_backend_roles.sql` after the users exist. It assigns the matching role values in `public.profiles`.
3. If you use different emails, update the matching `profiles.role` values in Supabase SQL Editor.
4. Configure the Next.js public environment and open `http://localhost:3000/admin`.

Roles:
- `ADMIN`: manage community records, campaigns and create expense requests.
- `SUPER_ADMIN`: admin access plus Safe treasury verification and expense approvals.
- `FINANCE_MANAGER`: admin access plus finance approvals and payment reconciliation.

The two required expense approvals must come from distinct users in the Super Admin and Finance Manager roles. A requester cannot approve their own expense.
