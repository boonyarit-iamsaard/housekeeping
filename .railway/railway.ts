import { defineRailway, github, preserve, project, service } from "railway/iac";

// Owns only the api and web services. Naming a partial keeps `plan` and
// `apply` from touching the database service.
export const partial = "apps";

// Variable values and secrets stay in the Railway dashboard. `preserve()`
// names each variable so `apply` leaves its value alone, and `plan` fails when
// a dashboard variable is missing from the list.

// Restart policy is "On Failure" in the dashboard and is not declared here:
// `apply` does not persist `restartPolicyType`, so `plan` would report it as
// pending forever.

const REPOSITORY = "boonyarit-iamsaard/housekeeping";

// Declared so `apply` leaves the container limits alone.
const CONTAINER_LIMITS = { cpu: 1, memoryBytes: 1_000_000_000 };

const SHARED_WATCH_PATTERNS = [
  "/packages/**",
  "/package.json",
  "/pnpm-lock.yaml",
  "/pnpm-workspace.yaml",
  "/.pnpmfile.cjs",
  "/.npmrc",
  "/tsconfig.base.json",
  "/.dockerignore",
];

export default defineRailway(() => {
  const api = service("api", {
    // `checkSuites` is "Wait for CI".
    source: github(REPOSITORY, { checkSuites: true }),
    env: {
      AUTH_RATE_LIMIT_ENABLED: preserve(),
      AUTH_SIGN_UP_ENABLED: preserve(),
      BETTER_AUTH_SECRET: preserve(),
      BETTER_AUTH_URL: preserve(),
      CLIENT_ORIGINS: preserve(),
      DATABASE_URL: preserve(),
    },
    build: {
      builder: "DOCKERFILE",
      dockerfilePath: "/apps/server/Dockerfile",
      watchPatterns: ["/apps/server/**", "/apps/web/package.json", ...SHARED_WATCH_PATTERNS],
    },
    deploy: {
      // Applies pending migrations before the new image takes traffic; a
      // failure stops the deploy and the old version keeps serving.
      preDeployCommand: ["node dist/migrate.js"],
      healthcheckPath: "/health",
      drainingSeconds: 10,
      limitOverride: { containers: CONTAINER_LIMITS },
    },
  });

  const web = service("web", {
    source: github(REPOSITORY, { checkSuites: true }),
    env: {
      VITE_API_ORIGIN: preserve(),
    },
    build: {
      builder: "DOCKERFILE",
      dockerfilePath: "/apps/web/Dockerfile",
      watchPatterns: ["/apps/web/**", "/apps/server/package.json", ...SHARED_WATCH_PATTERNS],
    },
    deploy: {
      healthcheckPath: "/",
      limitOverride: { containers: CONTAINER_LIMITS },
    },
  });

  return project("housekeeping", { resources: [api, web] });
});
