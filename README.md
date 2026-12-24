# Housekeeping

A TypeScript monorepo with a Hono API server, a React web app built with Vite,
Better Auth authentication, Drizzle ORM, and PostgreSQL 18. It provides the
plumbing stack: health and OpenAPI endpoints, email/password authentication with
long-lived sessions, sign-up availability status, and a generated API client.

## Prerequisites

- Node.js 24.22.1 or newer, with Corepack enabled to provide pnpm
- Docker, for the PostgreSQL 18 container

## Environment

Configure these required server environment variables:

- `DATABASE_URL` — PostgreSQL connection URL
- `BETTER_AUTH_SECRET` — secret string (at least 32 characters)
- `BETTER_AUTH_URL` — origin the API server answers on (e.g. `http://localhost:5000`)
- `CLIENT_ORIGINS` — comma-separated browser origins allowed for CORS (e.g. `http://localhost:4000`)

For the web app, see `apps/web/.env.example` (`VITE_API_ORIGIN`).

## Run it

```sh
pnpm install
pnpm db:start
pnpm dev
```

The web app runs on `http://localhost:4000` and the API server runs on
`http://localhost:5000`.

## Layout

| Path                | Contents                                                           |
| ------------------- | ------------------------------------------------------------------ |
| `apps/server`       | Hono API server (health, OpenAPI, auth, sign-up status, port 5000) |
| `apps/web`          | React web app built with Vite and TanStack Router (port 4000)      |
| `packages/auth`     | Better Auth configuration, session resolution, and password reset  |
| `packages/database` | Drizzle schema, migrations, and PostgreSQL connection/testing      |
| `packages/domain`   | Shared domain types and helpers                                    |
| `bruno`             | Bruno collection of API requests                                   |

[AGENTS.md](AGENTS.md) covers the checks to run and the commit and pull request
rules.
