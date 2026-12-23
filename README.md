# Housekeeping

A React web app and a .NET API backed by PostgreSQL, run together with Aspire.
It's an early scaffold: the API only reports its status so far.

## Prerequisites

- The .NET SDK version in [global.json](global.json)
- Node.js 24.22.1 or newer, with Corepack enabled to provide pnpm
- Docker, for the PostgreSQL container

## Run it

```sh
dotnet tool restore
dotnet husky install
cd Housekeeping.Web
pnpm install
cd ..
dotnet run --project Housekeeping.AppHost
```

The terminal prints a link to the Aspire dashboard, which lists the web app and
API addresses.

## Layout

| Path                           | Contents                                             |
| ------------------------------ | ---------------------------------------------------- |
| `Housekeeping.AppHost`         | Aspire host that starts the database, API and web    |
| `Housekeeping.Api`             | ASP.NET Core API                                     |
| `Housekeeping.ServiceDefaults` | Shared telemetry, health check and resilience setup  |
| `Housekeeping.Web`             | React app built with Vite, and the repo-wide tooling |
| `bruno`                        | Bruno collection of API requests                     |

[AGENTS.md](AGENTS.md) covers the checks to run and the commit and pull request
rules.
