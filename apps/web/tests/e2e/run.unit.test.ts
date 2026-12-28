import { EventEmitter } from "node:events";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

interface SpawnCallOptions {
  cwd?: string;
  env: NodeJS.ProcessEnv;
}

interface MockChildProcess extends EventEmitter {
  kill: ReturnType<typeof vi.fn>;
}

function createMockChild(): MockChildProcess {
  return Object.assign(new EventEmitter(), {
    kill: vi.fn(),
  });
}

const spawnMock = vi.fn((..._args: [string, readonly string[], Readonly<SpawnCallOptions>?]) =>
  createMockChild(),
);
const mkdtempMock = vi.fn();
const rmMock = vi.fn();
const createServerMock = vi.fn();

vi.mock("node:child_process", () => ({
  spawn: spawnMock,
}));

vi.mock("node:fs/promises", () => ({
  mkdtemp: mkdtempMock,
  rm: rmMock,
}));

vi.mock("node:net", () => ({
  createServer: createServerMock,
}));

function mockPortSequence(ports: readonly number[]): void {
  let index = 0;
  createServerMock.mockImplementation(() => {
    const port = ports[index];
    index += 1;
    const server = Object.assign(new EventEmitter(), {
      listen: vi.fn((...args: unknown[]) => {
        const callback = args.at(-1);
        if (typeof callback === "function") {
          queueMicrotask(() => {
            callback();
          });
        }
        return server;
      }),
      address: vi.fn(() => ({ port, address: "127.0.0.1", family: "IPv4" })),
      close: vi.fn((callback?: (error?: Error) => void) => {
        callback?.();
        return server;
      }),
    });
    return server;
  });
}

describe("runE2e", () => {
  beforeEach(() => {
    vi.resetModules();
    spawnMock.mockReset();
    mkdtempMock.mockReset();
    rmMock.mockReset();
    createServerMock.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.removeAllListeners("SIGINT");
    process.removeAllListeners("SIGTERM");
  });

  test("allocates free ports, strips leading --, and runs Playwright without building in non-CI mode", async () => {
    mockPortSequence([41234, 41235]);
    const child = createMockChild();
    spawnMock.mockImplementation(() => {
      queueMicrotask(() => child.emit("close", 0));
      return child;
    });

    const { runE2e } = await import("./run.ts");
    const exitCode = await runE2e({
      argv: ["--", "auth-smoke.spec.ts"],
      env: {},
    });

    expect(exitCode).toBe(0);
    expect(mkdtempMock).not.toHaveBeenCalled();
    expect(spawnMock).toHaveBeenCalledTimes(1);

    const firstCall = spawnMock.mock.calls[0];
    expect(firstCall?.[0]).toBe(process.execPath);
    expect(firstCall?.[1][0]).toContain("playwright");
    expect(firstCall?.[1].slice(1)).toEqual(["test", "auth-smoke.spec.ts"]);
    expect(firstCall?.[2]?.env.TEST_APP_PORT).toBe("41234");
    expect(firstCall?.[2]?.env.TEST_API_PORT).toBe("41235");
    expect(firstCall?.[2]?.env.CI).toBeUndefined();
    expect(firstCall?.[2]?.env.TEST_APP_DIST).toBeUndefined();
  });

  test("builds production bundle to temp dir, sets CI=1, strips --ci, and cleans up on success", async () => {
    mockPortSequence([42001, 42002]);
    mkdtempMock.mockResolvedValue("C:\\tmp\\housekeeping-web-e2e-abc");
    rmMock.mockResolvedValue(undefined);
    const buildChild = createMockChild();
    const playwrightChild = createMockChild();
    spawnMock
      .mockImplementationOnce(() => {
        queueMicrotask(() => buildChild.emit("exit", 0));
        return buildChild;
      })
      .mockImplementationOnce(() => {
        queueMicrotask(() => playwrightChild.emit("close", 0));
        return playwrightChild;
      });

    const { runE2e } = await import("./run.ts");
    const exitCode = await runE2e({
      argv: ["--ci", "--", "calendar.spec.ts"],
      env: {},
    });

    expect(exitCode).toBe(0);
    expect(mkdtempMock).toHaveBeenCalledTimes(1);
    expect(spawnMock).toHaveBeenCalledTimes(2);

    const buildCall = spawnMock.mock.calls[0];
    expect(buildCall?.[0]).toBe(process.execPath);
    expect(buildCall?.[1][0]).toContain("vite.js");
    expect(buildCall?.[1].slice(1)).toEqual([
      "build",
      "--outDir",
      "C:\\tmp\\housekeeping-web-e2e-abc",
      "--logLevel",
      "warn",
    ]);
    expect(buildCall?.[2]?.env.VITE_API_ORIGIN).toBe("http://localhost:42002");

    const pwCall = spawnMock.mock.calls[1];
    expect(pwCall?.[1].slice(1)).toEqual(["test", "calendar.spec.ts"]);
    expect(pwCall?.[2]?.env.CI).toBe("1");
    expect(pwCall?.[2]?.env.TEST_APP_DIST).toBe("C:\\tmp\\housekeeping-web-e2e-abc");
    expect(rmMock).toHaveBeenCalledWith("C:\\tmp\\housekeeping-web-e2e-abc", {
      recursive: true,
      force: true,
    });
  });

  test("treats env.CI=1 as CI mode even without --ci flag", async () => {
    mockPortSequence([42003, 42004]);
    mkdtempMock.mockResolvedValue("C:\\tmp\\housekeeping-web-e2e-env");
    rmMock.mockResolvedValue(undefined);
    const buildChild = createMockChild();
    const playwrightChild = createMockChild();
    spawnMock
      .mockImplementationOnce(() => {
        queueMicrotask(() => buildChild.emit("exit", 0));
        return buildChild;
      })
      .mockImplementationOnce(() => {
        queueMicrotask(() => playwrightChild.emit("close", 0));
        return playwrightChild;
      });

    const { runE2e } = await import("./run.ts");
    const exitCode = await runE2e({
      argv: [],
      env: { CI: "true" },
    });

    expect(exitCode).toBe(0);
    expect(mkdtempMock).toHaveBeenCalledTimes(1);
    expect(spawnMock).toHaveBeenCalledTimes(2);
    expect(rmMock).toHaveBeenCalledWith("C:\\tmp\\housekeeping-web-e2e-env", {
      recursive: true,
      force: true,
    });
  });

  test("cleans up temp dir without running Playwright when vite build fails", async () => {
    mockPortSequence([42005, 42006]);
    mkdtempMock.mockResolvedValue("C:\\tmp\\housekeeping-web-e2e-fail-build");
    rmMock.mockResolvedValue(undefined);
    const buildChild = createMockChild();
    spawnMock.mockImplementationOnce(() => {
      queueMicrotask(() => buildChild.emit("exit", 2));
      return buildChild;
    });

    const { runE2e } = await import("./run.ts");
    await expect(runE2e({ argv: ["--ci"], env: {} })).rejects.toThrow("client build exited with 2");

    expect(spawnMock).toHaveBeenCalledTimes(1);
    expect(rmMock).toHaveBeenCalledWith("C:\\tmp\\housekeeping-web-e2e-fail-build", {
      recursive: true,
      force: true,
    });
  });

  test("returns Playwright exit code and cleans up temp dir when Playwright fails", async () => {
    mockPortSequence([42007, 42008]);
    mkdtempMock.mockResolvedValue("C:\\tmp\\housekeeping-web-e2e-fail-pw");
    rmMock.mockResolvedValue(undefined);
    const buildChild = createMockChild();
    const playwrightChild = createMockChild();
    spawnMock
      .mockImplementationOnce(() => {
        queueMicrotask(() => buildChild.emit("exit", 0));
        return buildChild;
      })
      .mockImplementationOnce(() => {
        queueMicrotask(() => playwrightChild.emit("close", 1));
        return playwrightChild;
      });

    const { runE2e } = await import("./run.ts");
    const exitCode = await runE2e({ argv: ["--ci"], env: {} });

    expect(exitCode).toBe(1);
    expect(rmMock).toHaveBeenCalledWith("C:\\tmp\\housekeeping-web-e2e-fail-pw", {
      recursive: true,
      force: true,
    });
  });

  test("forwards SIGINT to Playwright, returns 130, and cleans up temp dir", async () => {
    mockPortSequence([42009, 42010]);
    mkdtempMock.mockResolvedValue("C:\\tmp\\housekeeping-web-e2e-sigint");
    rmMock.mockResolvedValue(undefined);
    const buildChild = createMockChild();
    const playwrightChild = createMockChild();
    playwrightChild.kill.mockImplementation(() => {
      queueMicrotask(() => playwrightChild.emit("close", 0));
      return true;
    });
    spawnMock
      .mockImplementationOnce(() => {
        queueMicrotask(() => buildChild.emit("exit", 0));
        return buildChild;
      })
      .mockImplementationOnce(() => {
        queueMicrotask(() => process.emit("SIGINT"));
        return playwrightChild;
      });

    const { runE2e } = await import("./run.ts");
    const exitCode = await runE2e({ argv: ["--ci"], env: {} });

    expect(playwrightChild.kill).toHaveBeenCalledWith("SIGINT");
    expect(exitCode).toBe(130);
    expect(rmMock).toHaveBeenCalledWith("C:\\tmp\\housekeeping-web-e2e-sigint", {
      recursive: true,
      force: true,
    });
  });

  test("forwards SIGTERM to Playwright as SIGINT and returns 143", async () => {
    mockPortSequence([42011, 42012]);
    const playwrightChild = createMockChild();
    playwrightChild.kill.mockImplementation(() => {
      queueMicrotask(() => playwrightChild.emit("close", 0));
      return true;
    });
    spawnMock.mockImplementationOnce(() => {
      queueMicrotask(() => process.emit("SIGTERM"));
      return playwrightChild;
    });

    const { runE2e } = await import("./run.ts");
    const exitCode = await runE2e({ argv: [], env: {} });

    expect(playwrightChild.kill).toHaveBeenCalledWith("SIGINT");
    expect(exitCode).toBe(143);
  });
});
