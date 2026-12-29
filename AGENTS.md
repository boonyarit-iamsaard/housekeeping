# Housekeeping agent instructions

## Monorepo layout and tools

Housekeeping is a pnpm and Turborepo TypeScript monorepo. Run all commands from
the repository root. `oxfmt`, `oxlint --type-aware`, and `markdownlint` live at
the root and cover the whole repository.

## Checks

Run the checks for what you changed before committing. The pre-commit hook
checks formatting and linting across the whole repo, the pre-push hook adds
type-checking, tests, and builds, and CI runs everything including audits.
Hooks only report, so fix and stage again.

```sh
# Routine CI gate (matches .husky/pre-push and .github/workflows/ci.yaml)
pnpm run ci

# Production-build browser gate (separate due to local resource limits)
pnpm run ci:e2e

# Auto-fix lint, formatting, and markdown
pnpm fix

# Formatting and linting
pnpm format
pnpm lint:md
pnpm lint
pnpm lint:fix

# Database migrations
pnpm check:database-migrations
pnpm check:migration-freeze

# Type-checking, tests, and builds
pnpm types:check
pnpm test
pnpm build

# Local PostgreSQL 18
pnpm db:start
pnpm db:stop
```

On a fresh clone, and again when Playwright's version changes, run:

```sh
pnpm install
pnpm --filter @housekeeping/web exec playwright install chromium
```

## UI work

Load the `impeccable` skill before the first edit to anything a user sees in
`apps/web`: layout, styles, components, icons, or copy. This holds inside every
other skill, including `/implement`, and in every subagent. Use `/tdd` for
behavior and `impeccable` for how it looks.

[apps/web/DESIGN.md](apps/web/DESIGN.md) is the authority on the look; update it in the
same change that alters the look. The approved pictures are in
[docs/design/lilac-hint/README.md](docs/design/lilac-hint/README.md).
[apps/web/PRODUCT.md](apps/web/PRODUCT.md) holds the product facts.

Give every UI ticket these acceptance criteria, and tick each one only with its
evidence in the pull request:

- Impeccable's finish review ran on the built screens, and its material findings
  are fixed.
- Before and after screenshots are compared at every default width, in light and
  dark.

## Review findings

Load the `second-pass` skill as soon as `code-review` or Impeccable's finish
review returns findings, before fixing or reporting any of them. This holds
inside every other skill, including `/implement`. The final report uses its
three groups: already fixed, left as is, and yours to decide.

## Screenshots

When changing an existing screen, take screenshots before and after the edit and
compare them. The command signs in to a seeded demo account and saves each route
in light and dark to `apps/web/shots/`, which git ignores. `SHOT_WIDTHS`
(default `390,768,1280`) and `SHOT_OPEN` (a button to open) are optional.

```sh
SHOT_ROUTES=today,all SHOT_DIR=shots/before pnpm test:e2e:shot
# After the edit: also saves <route>-compare.png, each shot beside its "before"
SHOT_ROUTES=today,all SHOT_DIR=shots/after pnpm test:e2e:shot
```

Only Chromium is supported; see
[ADR 0003](docs/adr/0003-chromium-only-browser-support.md).

## API requests

Keep API requests in the Bruno collection in `bruno/`. Never add `.http` files; git
ignores them.

## Database migrations

Schema changes ship as committed forward-only Drizzle migrations. Follow the
naming, rename-prompt, immutability, and expand-and-contract rules in
[docs/development/database-migrations.md](docs/development/database-migrations.md).
Merging a pull request that adds a migration authorizes it.

## Dependencies

pnpm refuses releases younger than three days. When an install fails on that,
use an older version. For an urgent security fix, exempt that one version with
`minimumReleaseAgeExclude` in `pnpm-workspace.yaml`, and remove the exemption
afterward.

## Commit messages

A commit message is one lowercase conventional subject of at most 72 characters.
Leave out the scope and the body; trailers are fine. The commit-msg hook
enforces this. Scopes wait for the first real feature: add each one to the hook
and here when it is needed.

## Branches and pull requests

`main` accepts changes only through pull requests; see
[ADR 0001](docs/adr/0001-protect-main-before-first-deployment.md). Before editing
tracked files, branch from an updated `main`, or reuse the branch when continuing
the same task. Keep one branch and pull request per coherent task. Name the
branch `<type>/<short-kebab-case-description>` with a commit type, such as
`docs/protected-main`. The branch type names the task; each commit's type names
its own changes.

The pull request title follows the commit rules above. Squash-merge once the
checks pass. The squash commit's subject is the pull request title (with the
number added by GitHub), and its body stays empty or holds one trailer passed
with `--body`, such as `--body "Co-Authored-By: …"`.

Before merging, tick every acceptance criterion the pull request meets on each
issue it closes. If one stays unmet, comment why on the issue and remove its
`Closes` line. The `Acceptance criteria` check fails until then, and ticking does
not re-run it, so re-run the failed job. If the token cannot re-run jobs, edit the
pull request body, which starts a new run.

```sh
gh pr merge <number> --squash --delete-branch
```

A branch behind `main` cannot merge. Run `gh pr update-branch <number>`, then
wait for the checks again.

## Local resource limits

The development machine runs out of memory before CPU, and containers share a
4 GB Docker VM. Run one container-backed task at a time, such as a database
test suite (`pnpm test`, `pnpm run ci`) or a browser suite (`pnpm test:e2e`,
`pnpm run ci:e2e`, `pnpm test:e2e:shot`): never run two at once, nor two copies
of one (including across parallel subagents).

A local Sonar scan (`pnpm sonar:scan`) runs alone: never beside tests, builds,
another scan, or any other container-backed task. See
[docs/development/local-sonar-scan.md](docs/development/local-sonar-scan.md).

## Agent skills

### Issue tracker

Issues and specs live in this repo's GitHub Issues, managed with `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage labels, each named after its role. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root, created when first needed. See `docs/agents/domain.md`.
