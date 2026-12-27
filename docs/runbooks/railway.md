# Runbook: provision and operate Railway

Operational procedure for deploying Housekeeping to Railway (`#89`).

Every secret and environment value goes into the Railway dashboard (or
Hostinger for DNS). Never commit secrets or write production values to a local
`.env` file or GitHub secrets. Build and deploy settings for `api` and `web`
live in `.railway/railway.ts` (named partial `apps`); the restart policy
("On Failure") is set in each service's dashboard **Settings → Deploy** page
because `railway config apply` does not persist `restartPolicyType`.

## Reference values

| Name             | Value                           |
| ---------------- | ------------------------------- |
| Project          | `housekeeping`                  |
| Environment      | `production`                    |
| Region           | Southeast Asia (Singapore)      |
| Web hostname     | `housekeeping.boonyarit.me`     |
| API hostname     | `api.housekeeping.boonyarit.me` |
| Postgres service | `database` (major version `18`) |
| IaC file         | `.railway/railway.ts` (`apps`)  |

## 1. Provision project and services

1. Create a Railway Hobby project named `housekeeping` with the default
   `production` environment in **Southeast Asia (Singapore)**.
2. Add **PostgreSQL** and name the service `database`. Verify the image tag is
   major version `18`, set the region to Singapore, and delete any **TCP Proxy**
   so `database` is reachable only over Railway's private network.
3. Create empty services named `api` and `web` in Singapore.
4. On `api`, turn **Serverless** (app sleeping) **off**. On both `api` and
   `web`, set **Restart Policy** to **On Failure**.
5. Set the environment variables below, then validate and apply `.railway/railway.ts`
   from the repo root (`railway link` to `housekeeping` / `production` first):

```sh
railway config plan
railway config apply
```

## 2. Environment variables

Generate `BETTER_AUTH_SECRET` locally without saving it to disk:

```sh
openssl rand -base64 32
```

Set these variables in the Railway dashboard:

| Service | Variable                  | Value                                   |
| ------- | ------------------------- | --------------------------------------- |
| `api`   | `DATABASE_URL`            | `${{database.DATABASE_URL}}`            |
| `api`   | `BETTER_AUTH_SECRET`      | Generated 32+ byte secret               |
| `api`   | `BETTER_AUTH_URL`         | `https://api.housekeeping.boonyarit.me` |
| `api`   | `CLIENT_ORIGINS`          | `https://housekeeping.boonyarit.me`     |
| `api`   | `AUTH_SIGN_UP_ENABLED`    | `true` (set to `false` after bootstrap) |
| `api`   | `AUTH_RATE_LIMIT_ENABLED` | `true`                                  |
| `web`   | `VITE_API_ORIGIN`         | `https://api.housekeeping.boonyarit.me` |

## 3. Pre-deploy migrations

`api` runs `node dist/migrate.js` in Railway's pre-deploy step on every deploy
(including deploy #1), with a 5-second lock timeout ([ADR 0005](../adr/0005-production-migrations-in-railway-pre-deploy.md)).
Never open a public TCP proxy or run `pnpm db:push` against production.

## 4. Custom domains and Hostinger DNS

1. Register `api.housekeeping.boonyarit.me` on `api` (port `5000`) and
   `housekeeping.boonyarit.me` on `web` (port `8080`) in Railway **Settings →
   Networking → Custom Domain**.
2. In Hostinger hPanel (**Domains → `boonyarit.me` → DNS / Nameservers**), add
   the CNAME and `_railway-verify` TXT records shown by Railway for
   `api.housekeeping` and `housekeeping`. Leave the apex (`@`) and `www` records
   untouched.

## 5. Verify HTTPS

Once DNS propagates and Railway issues TLS certificates, check all three URLs
return `200`:

PowerShell 7:

```powershell
foreach ($u in 'https://api.housekeeping.boonyarit.me/health', 'https://housekeeping.boonyarit.me/', 'https://boonyarit.me/') { "$(curl -sS -o NUL -w '%{http_code}' $u)  $u" }
```

Bash:

```sh
for u in \
  https://api.housekeeping.boonyarit.me/health \
  https://housekeeping.boonyarit.me/ \
  https://boonyarit.me/; do
  printf '%s  %s\n' "$(curl -sS -o /dev/null -w '%{http_code}' "$u")" "$u"
done
```

## 6. Phone PWA bootstrap

On your phone over mobile data (Chromium, per [ADR 0003](../adr/0003-chromium-only-browser-support.md)):

1. Open <https://housekeeping.boonyarit.me> and install the PWA (**Install app** / **Add to Home Screen**).
2. Open the installed app and sign up with the owner account.
3. Create and edit an entry, then sign out and sign back in.

## 7. Close public sign-up

1. In Railway **api → Variables**, set `AUTH_SIGN_UP_ENABLED=false` and
   redeploy `api`.
2. Confirm `/sign-up` redirects to `/sign-in` and the sign-in screen no longer
   offers sign-up.
3. Probe `POST /api/auth/sign-up/email` and confirm a non-2xx status:

   PowerShell 7:

   ```powershell
   curl -sS -o NUL -w '%{http_code}' -X POST https://api.housekeeping.boonyarit.me/api/auth/sign-up/email -H 'Content-Type: application/json' -H 'Origin: https://housekeeping.boonyarit.me' --data '{"email":"probe@example.com","password":"probe-password-123","name":"probe"}'
   ```

   Bash:

   ```sh
   curl -sS -o /dev/null -w '%{http_code}\n' -X POST \
     https://api.housekeeping.boonyarit.me/api/auth/sign-up/email \
     -H 'Content-Type: application/json' \
     -H 'Origin: https://housekeeping.boonyarit.me' \
     --data '{"email":"probe@example.com","password":"probe-password-123","name":"probe"}'
   ```

4. Sign in again on the phone to confirm the owner account still works.
