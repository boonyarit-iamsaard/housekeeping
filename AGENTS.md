# Housekeeping agent instructions

## Repo-wide tools live in `Housekeeping.Web`

`Housekeeping.Web/package.json` is the only `package.json`. Its `format`,
`format:check` and `lint:md` scripts step up to the repo root and cover every
JSON, YAML, Markdown and web file, including docs and .NET settings. CSharpier
owns C# and project XML.

## Checks

Run the checks for what you changed before committing. The pre-commit hook
checks formatting and linting across the whole repo, the pre-push hook adds both
builds, and CI runs everything. Hooks only report, so fix and stage again.

```sh
# C# and project files
dotnet csharpier format .
dotnet build Housekeeping.slnx -warnaserror

# Run pnpm from here
cd Housekeeping.Web

# JSON, YAML, Markdown and web files
pnpm format
pnpm lint:md

# Web code
pnpm lint
pnpm build
```

Corepack picks the pnpm version from the current directory, so `pnpm -C` from the
root runs an unpinned one.

On a fresh clone, run `dotnet tool restore` and `dotnet husky install` at the
root, then `pnpm install` in `Housekeeping.Web`.

## API requests

Keep API requests in the Bruno collection in `bruno/`. Never add `.http` files; git
ignores them.

## Dependencies

pnpm refuses releases younger than three days. When an install fails on that,
use an older version. For an urgent security fix, exempt that one version with
`minimumReleaseAgeExclude` in `Housekeeping.Web/pnpm-workspace.yaml`, and remove
the exemption afterward.

## Commit messages

Keep each commit atomic, with one lowercase conventional subject of at most 72
characters. Leave out the scope and the body; trailers are fine. The commit-msg
hook enforces this. Scopes wait for the first real feature: add each one to the
hook and here when it is needed.

## Branches and pull requests

`main` accepts changes only through pull requests; see
[ADR 0001](docs/adr/0001-protect-main-before-first-deployment.md). Before editing
tracked files, branch from an updated `main`, or reuse the branch when continuing
the same task. Name it `<type>/<short-kebab-case-description>` with a commit type,
such as `docs/protected-main`.

The pull request title follows the commit rules above and becomes the squash
subject, with the number added by GitHub. Squash-merge once the checks pass. The
body stays empty unless `--body` passes one trailer.

```sh
gh pr merge <number> --squash --delete-branch
```

A branch behind `main` cannot merge. Run `gh pr update-branch <number>`, then
wait for the checks again.

## Local resource limits

The development machine runs out of memory before CPU, and containers share a
4 GB Docker VM. Run one container-backed task at a time, such as the Aspire
AppHost or a database test suite.

## Agent skills

### Issue tracker

Issues and specs live in this repo's GitHub Issues, managed with `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage labels, each named after its role. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root, created when first needed. See `docs/agents/domain.md`.
