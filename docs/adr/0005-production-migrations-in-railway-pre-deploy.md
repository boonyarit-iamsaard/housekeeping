# Production applies migrations in Railway's pre-deploy step

From the very first deploy, committed Drizzle migrations run automatically in
the `api` service's Railway pre-deploy step (`node dist/migrate.js`). The
bundled migrator (`dist/migrate.js`) and `packages/database/drizzle` (copied to
`/app/drizzle`) ship inside the API container image and connect using `api`'s
own private `DATABASE_URL`. Drizzle applies pending migrations in one
transaction with a 5-second lock timeout (`LOCK_TIMEOUT_MS = 5_000`), so lock
contention or an error applies nothing, stops the deploy, and leaves the
previous release serving. Never open a TCP proxy or run `db:push` against
production. Merging a pull request that adds a migration authorizes it.

## Considered options

- Running the migrator when the server starts: rejected. A failed migration
  would crash the new version after Railway started it, and every restart
  would retry. Pre-deploy runs once before traffic.
- Running `db:migrate` or `db:push` through a temporary TCP proxy: rejected. It
  exposes the database to the internet for every schema change and drifts from
  the deploy that needs it.
- A GitHub Actions job holding production credentials: rejected. The database
  would need a public address and CI would hold a production secret, against
  [ADR 0004](0004-railway-single-hosting-provider.md)'s choice to keep the
  database private.
- A separate migration role with DDL rights: rejected. The `api` credentials
  already have DDL rights, so a second role adds another production secret
  without reducing the app's privileges.

## Consequences

- Committed migrations are immutable: CI runs `pnpm check:migration-freeze` and
  `pnpm check:database-migrations` to reject edits or deletions of existing
  migration files and schema drift.
- Every migration must follow expand-and-contract discipline so it remains
  compatible with the release it replaces: expand first, and drop or rename
  only in a later release once no deployed code reads the old shape (enforced
  by review, not CI).
- A wrong migration that applied is fixed with a newer migration; while
  off-Railway backups are deferred past v1
  ([ADR 0004](0004-railway-single-hosting-provider.md)), there is no pre-merge
  manual backup step.
