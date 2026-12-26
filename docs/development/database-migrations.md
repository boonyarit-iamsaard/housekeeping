# Database migrations

Schema changes are recorded as forward-only Drizzle migrations in the
`packages/database/drizzle/` folder. Generate every migration with an explicit
`snake_case` name, for example:

```sh
pnpm --filter @housekeeping/database exec drizzle-kit generate --name create_entries_table
```

The default four-digit `index` prefix is retained. For one-table changes, use
Laravel-style slugs:

- `create_<table>_table`, such as `create_entries_table`
- `add_<column>_to_<table>_table`, such as `add_archived_at_to_areas_table`
- `drop_<column>_from_<table>_table`, such as `drop_image_from_users_table`
- `alter_<table>_table_<change>`, such as `alter_entries_table_add_date_check`

For a change spanning several tables, use a `snake_case` intent slug instead,
such as `add_initial_domain_schema`. Keep one intent per migration; generate
unrelated changes separately. Never commit Drizzle's random names such as
`wild_hulk`.

CI enforces schema drift and the migration file-name shape mechanically
(`pnpm check:database-migrations`); the meaning of a slug remains a review
concern.

If `generate` asks whether a change is a rename, stop without answering the
prompt and give the owner this exact command to run on the host after reviewing
the rename:

```sh
pnpm --filter @housekeeping/database exec drizzle-kit generate --name <snake_case_name>
```

Committed migrations are immutable: fix a wrong migration with a newer one. CI
runs `pnpm check:migration-freeze` and fails a pull request that changes or
deletes a migration file on `main`; `_journal.json` may only gain entries.

Every migration should work with the release it replaces, because the old
version keeps serving if a new deploy fails. Expand first: add columns, tables,
and constraints the old code tolerates. Drop or rename only in a later release,
once no deployed code reads the old shape. Review checks this; CI does not.

Merging a pull request that adds a migration authorizes it.

`db:push` is only for experiments on a throwaway database; generate a named
migration before committing the resulting schema.
