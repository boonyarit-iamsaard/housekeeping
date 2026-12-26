import { parse } from "pg-connection-string";

// Loopback hosts, which reach a database on this machine. `::1` belongs here
// so `db:fresh` and `db:seed` accept IPv6 loopback URLs.
export const localDatabaseHosts: ReadonlySet<string> = new Set(["localhost", "127.0.0.1", "::1"]);

// Resolve the host the way `pg` will connect, so a `?host=` query parameter
// cannot redirect a URL whose authority names localhost.
export function assertLocalDatabaseUrl(url: string, action: "reset" | "seed" = "reset"): void {
  const host = parse(url).host ?? "";
  if (!localDatabaseHosts.has(host)) {
    throw new Error(`Refusing to ${action} non-local database host "${host}"`);
  }
}
