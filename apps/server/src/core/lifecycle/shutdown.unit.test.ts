import { afterEach, describe, expect, it, vi } from "vitest";
import type { ClosableServer } from "./shutdown.ts";
import { shutDown } from "./shutdown.ts";

describe("shutDown", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("closes the server before closing the database and sweeps idle connections", async () => {
    vi.useFakeTimers();
    const order: string[] = [];
    const closeIdleConnections = vi.fn();
    let completeClose: (() => void) | undefined;

    const server: ClosableServer = {
      close(callback) {
        order.push("server.close");
        completeClose = () => callback?.();
      },
      closeIdleConnections,
    };

    const closeDatabase = vi.fn(async () => {
      order.push("closeDatabase");
    });

    const promise = shutDown({ server, closeDatabase });

    await vi.advanceTimersByTimeAsync(250);
    expect(closeIdleConnections.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(closeDatabase).not.toHaveBeenCalled();

    completeClose?.();
    await promise;

    expect(order).toEqual(["server.close", "closeDatabase"]);
    const sweepsBeforeResolve = closeIdleConnections.mock.calls.length;
    await vi.advanceTimersByTimeAsync(300);
    expect(closeIdleConnections.mock.calls.length).toBe(sweepsBeforeResolve);
  });

  it("rejects without closing the database if server.close reports an error", async () => {
    const closeError = new Error("close failed");
    const server: ClosableServer = {
      close(callback) {
        callback?.(closeError);
      },
    };

    const closeDatabase = vi.fn(async () => undefined);

    await expect(shutDown({ server, closeDatabase })).rejects.toThrow("close failed");
    expect(closeDatabase).not.toHaveBeenCalled();
  });
});
