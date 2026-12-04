# RKWO platform

This repository is the initial pnpm workspace for the RKWO platform. `apps/web` is a Next.js / Material UI public website; `apps/api` is a NestJS API with a process health endpoint and Swagger at `/docs`.

## Development

Use Node.js 22+ and pnpm 10.34.3. Install with `pnpm install`, then use `pnpm dev:web` and `pnpm dev:api` in separate processes. Run `pnpm typecheck`, `pnpm test`, and `pnpm build` to verify the workspace.

## Phase 1 status

This is an incomplete foundation, not a production release. Database connectivity, Prisma schema and migrations, authentication, RBAC, dashboard protection, comprehensive application tests, and environment validation have not yet been implemented. The API includes a health-controller unit test and HTTP integration tests covering the health route, unknown routes, security headers, and Swagger documentation. No donation, blood request, payment, or financial functionality is available. No personal data should be entered into this application until its security and infrastructure are complete and reviewed.

The approved stack and phased scope are documented in the project brief. Do not merge or deploy without explicit approval.
