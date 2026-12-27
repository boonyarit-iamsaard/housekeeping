import { describe, expect, it } from "vitest";
import { sonarScannerArguments } from "./scanner-arguments.ts";

describe("sonarScannerArguments", () => {
  it("scans the repository into the local server's project", () => {
    expect(
      sonarScannerArguments({
        serverUrl: "http://127.0.0.1:55001",
        repository: "C:\\Users\\someone\\housekeeping",
      }),
    ).toEqual([
      "-Dsonar.host.url=http://127.0.0.1:55001",
      "-Dsonar.projectBaseDir=C:\\Users\\someone\\housekeeping",
      "-Dsonar.projectKey=housekeeping",
      "-Dsonar.scm.disabled=true",
    ]);
  });
});
