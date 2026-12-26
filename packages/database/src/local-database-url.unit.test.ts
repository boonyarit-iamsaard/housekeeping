import { describe, expect, test } from "vitest";
import { assertLocalDatabaseUrl } from "./local-database-url.ts";

describe("assertLocalDatabaseUrl", () => {
  test.each([
    "postgresql://postgres:password@localhost:5432/housekeeping",
    "postgresql://postgres:password@127.0.0.1:5432/housekeeping",
    "postgresql://postgres:password@[::1]:5432/housekeeping",
  ])("accepts %s", (url) => {
    expect(() => assertLocalDatabaseUrl(url)).not.toThrow();
  });

  test.each([
    {
      description: "a Railway proxy host",
      url: "postgresql://postgres:password@postgres-production-1234.proxy.rlwy.net:5432/housekeeping",
      host: "postgres-production-1234.proxy.rlwy.net",
    },
    {
      description: "a private-network host",
      url: "postgresql://postgres:password@postgres.internal:5432/housekeeping",
      host: "postgres.internal",
    },
    {
      description: "a non-loopback IP address",
      url: "postgresql://postgres:password@192.168.1.42:5432/housekeeping",
      host: "192.168.1.42",
    },
    {
      description: "a local URL whose host query parameter names a remote host",
      url: "postgresql://postgres:password@localhost:5432/housekeeping?host=postgres-production-1234.proxy.rlwy.net",
      host: "postgres-production-1234.proxy.rlwy.net",
    },
    {
      description: "a URL without a host",
      url: "postgresql://postgres:password@/housekeeping",
      host: "",
    },
  ])("refuses $description", ({ url, host }) => {
    expect(() => assertLocalDatabaseUrl(url)).toThrow(
      `Refusing to reset non-local database host "${host}"`,
    );
  });

  test("names the seed action when supplied", () => {
    expect(() =>
      assertLocalDatabaseUrl("postgresql://postgres:password@db.invalid:5432/housekeeping", "seed"),
    ).toThrow('Refusing to seed non-local database host "db.invalid"');
  });
});
