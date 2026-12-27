# syntax=docker/dockerfile:1
# Built from the repository root:
#   docker build --build-arg VITE_API_ORIGIN=https://api.housekeeping.boonyarit.me -f apps/web/Dockerfile .
FROM node:24-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS base
RUN corepack enable
WORKDIR /repo

FROM base AS build
ARG VITE_API_ORIGIN
RUN test -n "$(printf '%s' "$VITE_API_ORIGIN" | tr -d '[:space:]')" \
  || { echo "VITE_API_ORIGIN build arg is required" >&2; exit 1; }
# Download packages in a layer keyed only by the lockfile and install inputs,
# so a source change reinstalls offline instead of refetching every package.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .pnpmfile.cjs .npmrc ./
RUN pnpm fetch --frozen-lockfile
# Only what the web build reads, so an API-only change keeps these layers
# cached. The other workspace manifests keep the lockfile's importers complete.
COPY tsconfig.base.json ./
COPY apps/server/package.json apps/server/package.json
COPY packages/auth/package.json packages/auth/package.json
COPY packages/database/package.json packages/database/package.json
COPY packages/seed/package.json packages/seed/package.json
COPY packages/domain packages/domain
COPY apps/web apps/web
RUN pnpm install --frozen-lockfile --offline --filter @housekeeping/web...
ENV VITE_API_ORIGIN=${VITE_API_ORIGIN}
RUN pnpm --filter @housekeeping/web exec vite build

FROM caddy:2-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0 AS runtime
RUN addgroup -S caddy \
  && adduser -S -G caddy -H -D caddy \
  && chown -R caddy:caddy /config /data
COPY apps/web/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /repo/apps/web/dist /srv
USER caddy
RUN caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
EXPOSE 8080
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
