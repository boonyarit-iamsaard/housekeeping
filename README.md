# Housekeeping

A TypeScript monorepo with a Hono API server, a React web app built with Vite,
and PostgreSQL 18. It's an early scaffold: the API only serves a liveness
`/health` endpoint so far.

## Prerequisites

- Node.js 24.22.1 or newer, with Corepack enabled to provide pnpm
- Docker, for the PostgreSQL 18 container

## Run it

```sh
pnpm install
pnpm db:start
pnpm dev
```

The web app runs on `http://localhost:4000` and the API server runs on
`http://localhost:5000`.

## Layout

| Path              | Contents                                   |
| ----------------- | ------------------------------------------ |
| `apps/server`     | Hono API server (`GET /health`, port 5000) |
| `apps/web`        | React web app built with Vite (port 4000)  |
| `packages/domain` | Shared domain types and helpers            |
| `bruno`           | Bruno collection of API requests           |

[AGENTS.md](AGENTS.md) covers the checks to run and the commit and pull request
rules.
