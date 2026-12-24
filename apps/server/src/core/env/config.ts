import * as z from "zod";

const originUrlSchema = z.url({ protocol: /^https?$/ }).transform((value) => new URL(value).origin);

const booleanFlagSchema = z.enum(["true", "false"]).optional();

const serverEnvSchema = z.object({
  PORT: z
    .string()
    .optional()
    .transform((raw) => {
      if (raw === undefined || raw === "") {
        return 5000;
      }
      const parsed = Number(raw);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
        throw new Error(`Invalid PORT: ${raw}`);
      }
      return parsed;
    }),
  HOST: z.string().min(1).default("0.0.0.0"),
  DATABASE_URL: z.url({ protocol: /^postgres(?:ql)?$/ }),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: originUrlSchema,
  CLIENT_ORIGINS: z
    .string()
    .transform((raw) =>
      raw
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0),
    )
    .pipe(z.array(originUrlSchema).min(1)),
  AUTH_RATE_LIMIT_ENABLED: booleanFlagSchema,
  AUTH_SIGN_UP_ENABLED: booleanFlagSchema,
});

export interface ServerConfig {
  port: number;
  host: string;
  databaseUrl: string;
  authSecret: string;
  authBaseUrl: string;
  clientOrigins: readonly string[];
  authRateLimitEnabled: boolean | undefined;
  signUpEnabled: boolean;
}

export function parseServerEnv(source: NodeJS.ProcessEnv): ServerConfig {
  const parsed = serverEnvSchema.parse(source);
  return {
    port: parsed.PORT,
    host: parsed.HOST,
    databaseUrl: parsed.DATABASE_URL,
    authSecret: parsed.BETTER_AUTH_SECRET,
    authBaseUrl: parsed.BETTER_AUTH_URL,
    clientOrigins: parsed.CLIENT_ORIGINS,
    authRateLimitEnabled:
      parsed.AUTH_RATE_LIMIT_ENABLED === undefined
        ? undefined
        : parsed.AUTH_RATE_LIMIT_ENABLED === "true",
    signUpEnabled: parsed.AUTH_SIGN_UP_ENABLED !== "false",
  };
}
