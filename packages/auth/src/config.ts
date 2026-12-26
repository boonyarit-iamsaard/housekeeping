import { authSchema } from "@housekeeping/database/auth";
import type { Database } from "@housekeeping/database/connection";
import { seedDefaultAreas } from "@housekeeping/database/seed-areas";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

export const DEFAULT_COOKIE_PREFIX = "housekeeping";

/** Long-lived single-owner session duration: 30 days, refreshed daily. */
export const SESSION_EXPIRES_IN_SECONDS = 60 * 60 * 24 * 30;
export const SESSION_UPDATE_AGE_SECONDS = 60 * 60 * 24;

export interface AuthOptions {
  db: Database;
  /** At least 32 characters; validated by the app that reads its environment. */
  secret: string;
  /** The origin this mount answers on, so its session cookie is host-only. */
  baseURL: string;
  /**
   * Browser origins other than `baseURL` that may send credentialed requests,
   * such as the SPA origin.
   */
  trustedOrigins?: readonly string[];
  /**
   * Names this mount's cookies (`<prefix>.session_token`). Defaults to
   * `"housekeeping"`.
   */
  cookiePrefix?: string;
  /**
   * Whether Better Auth throttles its own endpoints. Omitted, it follows
   * Better Auth's default: on only under NODE_ENV=production.
   */
  rateLimitEnabled?: boolean;
  /** False refuses new email/password sign-ups. Defaults to true. */
  signUpEnabled?: boolean;
}

export function createAuth({
  db,
  secret,
  baseURL,
  trustedOrigins,
  cookiePrefix = DEFAULT_COOKIE_PREFIX,
  rateLimitEnabled,
  signUpEnabled,
}: Readonly<AuthOptions>) {
  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: authSchema,
      usePlural: true,
      transaction: true,
    }),
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await seedDefaultAreas(db, user.id);
          },
        },
      },
    },
    emailAndPassword: {
      enabled: true,
      disableSignUp: signUpEnabled === false,
    },
    session: {
      expiresIn: SESSION_EXPIRES_IN_SECONDS,
      updateAge: SESSION_UPDATE_AGE_SECONDS,
    },
    secret,
    baseURL,
    trustedOrigins: [...(trustedOrigins ?? [])],
    ...(rateLimitEnabled === undefined ? {} : { rateLimit: { enabled: rateLimitEnabled } }),
    advanced: {
      // Better Auth skips origin and CSRF checks under NODE_ENV=test unless
      // told otherwise; keep them on so tests exercise the real contract.
      disableOriginCheck: false,
      disableCSRFCheck: false,
      cookiePrefix,
      database: {
        // PostgreSQL 18 owns id generation via `uuidv7()` column defaults.
        generateId: false,
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
