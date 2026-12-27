import { describe, expect, it } from "vitest";

import { isScanProject } from "./stack.ts";

describe("isScanProject", () => {
  it("owns the projects of one-off runs", () => {
    expect(isScanProject("housekeeping-sonar-1a2b3c4d")).toBe(true);
  });

  it("leaves every other Compose project alone", () => {
    expect(isScanProject("housekeeping")).toBe(false);
    expect(isScanProject("housekeeping-sonar")).toBe(false);
    expect(isScanProject("housekeeping-sonarqube")).toBe(false);
    expect(isScanProject("other-housekeeping-sonar-1a2b3c4d")).toBe(false);
    expect(isScanProject("")).toBe(false);
  });
});
