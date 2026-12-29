# Local Sonar scan

`pnpm sonar:scan` runs SonarQube Community Build on demand, with its **Sonar way
comprehensive** profile, and exports every issue and security hotspot. The version is
pinned in [`docker-compose.sonar.yaml`](../../docker-compose.sonar.yaml) and the
profile in `scripts/sonar/server.ts`, so every machine finds the same issues. The
scan is advisory: it is not part of the hooks or CI, and its quality gate blocks
nothing.

Run it alone, after `pnpm install`. See [resource cost](#resource-cost).

```sh
pnpm sonar:scan
pnpm sonar:clean
```

Each scan removes anything an earlier scan left behind, starts a server on a
free loopback port with a random admin password, runs the scanner, writes the
reports, and then removes every container, volume, and network it created. It
cleans up when the scan fails or you interrupt it too. A new scan also stops
one that is still running. The clean-up matches only Compose projects named
`housekeeping-sonar-<id>`, so it leaves the local PostgreSQL container and its
data alone.

`pnpm sonar:clean` removes a kept or abandoned server without scanning. Use it
when a scan was killed rather than interrupted, since a killed scan cannot
clean up.

The scanner is `@sonar/scan`, which runs on the host because a containerized
one stalls on native Windows. On its first run it downloads a Java runtime and
the scanner engine into `~/.sonar/cache`. The scan needs no environment file
and saves no credentials.

## Flags

| Flag             | Commands                    | Effect                                                               |
| ---------------- | --------------------------- | -------------------------------------------------------------------- |
| `--keep`         | `sonar:scan`                | Leave the server running, and print its URL and admin password       |
| `--purge-images` | `sonar:scan`, `sonar:clean` | Also remove the SonarQube image, which the next scan downloads again |

`--keep` wins over `--purge-images`, because a running server needs its image.

## Reports

The scan writes `issues.json` and `issues.md` to `.sonar-reports/`, which Git
ignores and the next scan overwrites. Paths start at the repository root. The
JSON keeps rule names, related locations, and hotspot details; the
Markdown is the readable list. After `--keep`, both link to the dashboard.

Every scan starts from an empty server, so there is no history and no triage
carried over from the dashboard. Record an accepted finding in
`sonar-project.properties` instead, for one rule and the narrowest path, with a
comment giving the reason.

## What is analyzed

[`sonar-project.properties`](../../sonar-project.properties) covers the apps,
packages, scripts, and the Railway configuration. Vitest tests (`*.test.ts`) and
the browser suite count as test code; the helpers in `src/testing/` count as
source. The generated route tree, API client, and Drizzle snapshots are left
out. The scan runs no tests and imports no coverage.

## TypeScript version

Sonar does not use this repository's TypeScript. It analyzes the code with its
own bundled version, 6.0.3 at the time of writing. An option, `lib` value, or
syntax that only TypeScript 7.1 knows, such as a `target` of `es2026`, passes
`pnpm types:check` but can weaken the scan without failing it: Sonar skips the
config, and rules that need types find less.

After changing `tsconfig.base.json` or upgrading the pinned SonarQube
image, compare the scan's log with the
[first scan checklist](../research/sonar-typescript-7-support.md#first-scan-checklist).
The same note describes a separate `tsconfig.sonar.json` as the workaround.

## Resource cost

Measured on native Windows (24 GB of memory, 16 threads) with the image and
`~/.sonar/cache` already downloaded, in scans run alone. The times are from four
scans on 2026-12-29, the rest from two on 2026-12-27:

| Measure                                     | Result         |
| ------------------------------------------- | -------------- |
| Time                                        | 1m23s to 2m26s |
| Free host memory used at peak               | 5.3 and 3.2 GB |
| Docker VM memory at peak, with PostgreSQL's | 2.7 of 3.8 GB  |
| Disk, for the image                         | 2.4 GB         |

Each scan prints its total time when it ends, unless you interrupt it.

That leaves no room for a test suite, a build, or a second scan beside it. The
first scan on a machine takes longer because it downloads the image, the Java
runtime, and the scanner engine.

If the server fails, the scan prints its container state, including whether it
was killed for running out of memory, and the end of its log.
