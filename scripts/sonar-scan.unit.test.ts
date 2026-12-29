import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { exportReport } from "./sonar/report.ts";
import { removeScanProject } from "./sonar/stack.ts";

vi.mock("./sonar/report.ts", () => ({ exportReport: vi.fn() }));
vi.mock("./sonar/server.ts", () => ({ provisionServer: vi.fn(async () => ({})) }));
vi.mock("./sonar/stack.ts");

beforeEach(() => {
  vi.resetModules();
  vi.spyOn(console, "log").mockReturnValue();
  vi.spyOn(console, "error").mockReturnValue();
  vi.mocked(removeScanProject).mockImplementation(() => {
    throw new Error("Docker is not running");
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  process.exitCode = undefined;
  process.removeAllListeners("SIGINT");
  process.removeAllListeners("SIGTERM");
});

test("fails a successful scan whose clean-up fails", async () => {
  await import("./sonar-scan.ts");

  await vi.waitFor(() => expect(removeScanProject).toHaveBeenCalled());
  expect(process.exitCode).toBe(1);
});

test("keeps the interrupt's exit code when the clean-up fails", async () => {
  const exit = vi.spyOn(process, "exit").mockImplementation(() => {
    throw new Error("exited");
  });
  vi.mocked(exportReport).mockReturnValue(new Promise(() => {}));
  // Not awaited: the module finishes loading only when its scan does.
  void import("./sonar-scan.ts");
  await vi.waitFor(() => expect(exportReport).toHaveBeenCalled());

  expect(() => process.emit("SIGINT")).toThrow("exited");
  expect(exit).toHaveBeenCalledWith(130);
});
