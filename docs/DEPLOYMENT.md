# RKWO deployment checklist

- Deploy `apps/web` as a Next.js application and `apps/api` as a NestJS Node.js service.
- Set `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for the web app.
- Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAILS`, `SUPER_ADMIN_EMAILS`, `FINANCE_MANAGER_EMAILS`, `WEB_ORIGIN`, `API_PORT` and `SEPOLIA_RPC_URL` in the API environment.
- Apply SQL migrations `20261204000100`, `20261204000200` and `20261204000300` in order.
- Create the RKWO Safe on Ethereum Sepolia with three organization-controlled owners and a threshold of 2; verify it in the admin dashboard.
- Never deploy with a mainnet private key in the test environment. The API does not need a private key.
- Configure HTTPS, exact CORS origins, backups, monitoring, rate limiting and abuse protection.
- Run typecheck, tests, production build, contract compile/tests and the full Sepolia end-to-end guide.
- Do not enable Ethereum mainnet until independent security and legal/compliance reviews and written organizational approval are complete.
