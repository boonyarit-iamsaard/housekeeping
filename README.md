# Housekeeping

A TypeScript monorepo with a Hono API server, a React web app built with Vite,
Better Auth authentication, Drizzle ORM, and PostgreSQL 18. It provides the
plumbing stack: health and OpenAPI endpoints, email/password authentication with
long-lived sessions, sign-up availability status, and a generated API client.

## Prerequisites

- Node.js 24.22.1 or newer, with Corepack enabled to provide pnpm
- Docker, for the PostgreSQL 18 container

## Environment

Copy each package's `.env.example` to `.env` before running locally:

- `packages/database/.env.example` (`DATABASE_URL` for `db:migrate`, `db:push`, `db:studio`)
- `packages/seed/.env.example` (`DATABASE_URL` for `db:fresh`, `db:seed`)
- `apps/server/.env.example` (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `CLIENT_ORIGINS`)
- `apps/web/.env.example` (`VITE_API_ORIGIN`)

## Run it

```sh
pnpm install
cp packages/database/.env.example packages/database/.env
cp packages/seed/.env.example packages/seed/.env
cp apps/server/.env.example apps/server/.env
cp apps/web/.env.example apps/web/.env
pnpm db:start
pnpm db:migrate
pnpm dev
```

The web app runs on `http://localhost:4000` and the API server runs on
`http://localhost:5000`.

## Database commands

| Command           | Purpose                                                                             |
| ----------------- | ----------------------------------------------------------------------------------- |
| `pnpm db:start`   | Start local PostgreSQL and wait for its health check                                |
| `pnpm db:stop`    | Stop PostgreSQL, retaining the data volume                                          |
| `pnpm db:push`    | Push the schema straight to `DATABASE_URL`; for experiments on a throwaway database |
| `pnpm db:migrate` | Apply pending committed migrations                                                  |
| `pnpm db:fresh`   | Reset a local database and rebuild it from committed migrations                     |
| `pnpm db:seed`    | Fill a local, migrated database with sample entries and print the demo credentials  |
| `pnpm db:studio`  | Open Drizzle Studio                                                                 |

`db:fresh` and `db:seed` read `DATABASE_URL` from `packages/seed/.env` and
refuse any non-loopback host. They also refuse a database holding any account
other than the demo account (`demo@housekeeping.localhost`); pass
`--allow-other-accounts` to proceed anyway. `pnpm db:seed` replaces only the
demo account on re-run and prints its email and fixed fake password. Run
`pnpm db:fresh --seed` to reset the database and seed it in one step.

## Code quality scan

`pnpm sonar:scan` runs an optional SonarQube scan and exports its findings; see
[docs/development/local-sonar-scan.md](docs/development/local-sonar-scan.md).

## Layout

| Path                | Contents                                                           |
| ------------------- | ------------------------------------------------------------------ |
| `apps/server`       | Hono API server (health, OpenAPI, auth, sign-up status, port 5000) |
| `apps/web`          | React web app built with Vite and TanStack Router (port 4000)      |
| `packages/auth`     | Better Auth configuration, session resolution, and password reset  |
| `packages/database` | Drizzle schema, migrations, and PostgreSQL connection/testing      |
| `packages/domain`   | Shared domain types and helpers                                    |
| `packages/seed`     | Local database reset (`db:fresh`) and sample data seed (`db:seed`) |
| `bruno`             | Bruno collection of API requests                                   |

[AGENTS.md](AGENTS.md) covers the checks to run and the commit and pull request
rules.
