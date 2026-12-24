# Switch to the bookkeeping TypeScript stack and two-origin hosting

Housekeeping started from a .NET 11, EF Core, and Aspire skeleton, while the
owner's sibling project (`bookkeeping`) already runs a TypeScript monorepo
stack using pnpm, Turborepo, Hono, Drizzle, Better Auth, Vite, TanStack
Router, and TanStack Query. Keeping .NET meant rebuilding authentication,
RFC 9457 error handling, OpenAPI client generation, and Railway deployment
conventions in a second language and runtime.

We replace the .NET, EF Core, and Aspire skeleton with the `bookkeeping`
TypeScript monorepo stack, shaped for a two-service, two-origin Railway
deployment (API container and static SPA container) using an explicit CORS
allowlist, host-only API cookies, and `VITE_API_ORIGIN` on the client. We keep
Housekeeping's TypeScript 7 (`~7.1.2`), `oxlint --type-aware`, `oxfmt`, and
npm Husky (preserving the POSIX `commit-msg` hook).

## Considered options

- Stay on .NET 11, EF Core, and Aspire: rejected. It duplicates plumbing that
  already exists and is proven in `bookkeeping`, slowing down feature work for
  a single maintainer.
- Adopt Biome and Prettier from `bookkeeping`: rejected. Housekeeping already
  runs `oxlint` and `oxfmt` cleanly and wants to stay on that toolchain while
  matching `bookkeeping`'s strict rule set.
- Single-origin hosting (reverse-proxying the SPA and API behind one origin):
  rejected for now. Two-service, two-origin hosting matches `bookkeeping`'s
  Railway setup directly with an explicit CORS allowlist and host-only cookies.

## Consequences

- All `.NET`, Aspire, and CSharpier projects and config files are removed; the
  repository uses one Node.js/pnpm toolchain.
- The `main` branch ruleset ([ADR 0001](0001-protect-main-before-first-deployment.md))
  must be updated to require the new `CI` job instead of `.NET` and
  `Web and docs`.
- Local development uses PostgreSQL 18 via Docker Compose on `127.0.0.1:5432`
  with `housekeeping-*` container, volume, and network names, the API on port
  `5000`, and the Vite web client on port `4000`.
- OpenTelemetry from Aspire is not carried over for v1; structured logs and
  `X-Request-Id` suffice.
