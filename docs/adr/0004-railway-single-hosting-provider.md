# Railway hosts the API, the web client, and PostgreSQL

The app has one user, in Thailand, who captures entries on a phone throughout
the day, so first-save latency after idle matters and throughput does not. We
deploy everything to a dedicated Railway Hobby project (`housekeeping`, default
`production` environment) in Southeast Asia (Singapore): the Hono Node.js API
container (`api`), the Caddy static SPA container (`web`), and Railway-managed
PostgreSQL 18 (`database`) reachable only over Railway's private network with no
public TCP proxy. The client and API keep separate origins under `boonyarit.me`
([ADR 0002](0002-switch-to-bookkeeping-typescript-stack.md)):
`housekeeping.boonyarit.me` and `api.housekeeping.boonyarit.me`, configured via
CNAME and verification TXT records at Hostinger without touching the apex (`@`)
or `www` records.

Deploys come from Railway's GitHub integration on `main`, gated on passing CI
checks (`checkSuites: true`, including the Chromium Playwright browser suite).
The `api` service keeps app sleeping (serverless) disabled so mobile capture
does not hit cold-start delays, and public sign-up is closed
(`AUTH_SIGN_UP_ENABLED=false`) once the owner's account exists.

Railway's Hobby plan does not include automated volume backups (those require
Pro), and off-Railway encrypted S3 backups plus recovery drills are deferred
past v1. Unlike `bookkeeping` (a financial ledger), Housekeeping holds personal
tasks and notes whose loss severity is lower, so real personal entries are
held in v1 without automated backups in order to ship v1 promptly with the risk
consciously accepted and recorded in issue `#8`.

## Considered options

- Cloudflare Workers with Neon free: rejected. Workers would add a second
  runtime beside the Node.js one ADR 0002 chose and the tests exercise, and
  Neon's free tier suspends compute when idle, putting a wake-up delay on
  capture for a single user.
- Static client on Cloudflare Pages or Vercel with the API on Railway: rejected
  for cohesion. The service worker precaches the shell, so an edge CDN adds
  almost nothing after the first visit, and one provider keeps one dashboard,
  one deploy mechanism, and private networking to the database.
- Railway Pro or off-Railway S3 backups before v1: rejected for v1. Extra cost
  and operational setup are not warranted for personal tasks and notes at
  launch; off-Railway encrypted backups remain tracked for post-v1 in `#8`.

## Consequences

- The personal site's DNS host and nameservers stay at Hostinger; the API
  record is not proxied through a CDN.
- Build and deploy settings for `api` and `web` live in `.railway/railway.ts`
  under the named partial `apps`, leaving `database` untouched by `plan` and
  `apply`.
- Real personal data in v1 has no automated off-Railway backup until the post-v1
  backup task is implemented; revisit this posture if data criticality grows.
