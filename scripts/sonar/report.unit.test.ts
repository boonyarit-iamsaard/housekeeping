import { writeFile } from "node:fs/promises";

import { expect, test, vi } from "vitest";
import { z } from "zod";
import { exportReport } from "./report.ts";

vi.mock("node:fs/promises", () => ({ mkdir: vi.fn(), writeFile: vi.fn() }));

const flows = [
  { locations: [{ component: "housekeeping:packages/domain/src/entry.ts", msg: "Source" }] },
];
const responses: Record<string, unknown> = {
  "ce/task": { task: { id: "task", status: "SUCCESS", analysisId: "analysis" } },
  "issues/search": {
    paging: { total: 1 },
    issues: [
      {
        key: "issue",
        component: "housekeeping:apps/web/src/main.tsx",
        message: "Fix this",
        rule: "typescript:S1",
        flows,
      },
    ],
    components: [
      { key: "housekeeping", qualifier: "TRK" },
      { key: "housekeeping:apps/web/src/main.tsx", qualifier: "FIL" },
    ],
  },
  "hotspots/search": { paging: { total: 1 }, hotspots: [{ key: "hotspot" }] },
  "hotspots/show": {
    key: "hotspot",
    message: "Review this",
    status: "TO_REVIEW",
    component: { key: "housekeeping:scripts/sonar/stack.ts", path: "scripts/sonar/stack.ts" },
    rule: { key: "typescript:S2" },
    flows,
  },
};

test("exports every issue, component, and hotspot path from the repository root", async () => {
  await exportReport({
    server: {
      url: "http://127.0.0.1:9000",
      request: async (path) => responses[path.split("?")[0] ?? ""],
    },
    taskId: "task",
    linkDashboard: false,
  });

  const [json, markdown] = vi.mocked(writeFile).mock.calls.map(([, content]) => content);
  const relativeFlows = [
    { locations: [{ component: "packages/domain/src/entry.ts", msg: "Source" }] },
  ];
  expect(JSON.parse(z.string().parse(json))).toMatchObject({
    issues: [{ component: "apps/web/src/main.tsx", flows: relativeFlows }],
    components: [{ key: "housekeeping" }, { key: "apps/web/src/main.tsx" }],
    hotspots: [{ component: { key: "scripts/sonar/stack.ts" }, flows: relativeFlows }],
  });
  expect(markdown).not.toContain("housekeeping:");
});
