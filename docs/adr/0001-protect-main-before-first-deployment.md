# Protect `main` before the first deployment

Nothing deploys from this repository yet, and direct commits to `main` were
faster for its one maintainer. We still protect `main` now, so that practice
here matches the sibling project `bookkeeping` and the rules are in place before
a push can reach production. A ruleset requires a pull request, linear history
and four passing checks: `Dependency Review`, `Workflow lint`, `.NET` and
`Web and docs`.

## Considered options

- Wait for the first deployment and keep committing directly: rejected. The local
  hooks can be skipped, and CI would only report a problem after it reached
  `main`.
- Require an approval: rejected. The one maintainer cannot approve their own pull
  request.
- No bypass: rejected. A broken required check would also block its own fix. The
  repository admin can bypass the rules, but only from a pull request.

## Consequences

- Renaming a required CI job blocks every merge until the ruleset names the new
  job.
- A branch must be up to date with `main`, so each merge makes the other open pull
  requests update and run their checks again.
- The ruleset and the other GitHub settings live outside the repository, and only
  the owner can change them.
