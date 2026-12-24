import * as z from "zod";

const clientEnvSchema = z.object({
  VITE_API_ORIGIN: z.url({ protocol: /^https?$/ }).transform((value) => new URL(value).origin),
});

export interface ClientConfig {
  readonly apiOrigin: string;
}

export function parseClientConfig(source: Readonly<Record<string, unknown>>): ClientConfig {
  const parsed = clientEnvSchema.parse(source);
  return { apiOrigin: parsed.VITE_API_ORIGIN };
}

export function readClientConfig(): ClientConfig {
  return parseClientConfig({ VITE_API_ORIGIN: import.meta.env.VITE_API_ORIGIN });
}
