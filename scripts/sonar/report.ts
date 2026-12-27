import { mkdir, writeFile } from "node:fs/promises";
import { setInterval } from "node:timers/promises";

import { z } from "zod";
import type { SonarServer } from "./server.ts";
import { LOCAL_PROJECT_KEY } from "./server.ts";

const keyedSchema = z.looseObject({ key: z.string() });
const flowsSchema = z
  .array(
    z.looseObject({
      locations: z
        .array(
          z.looseObject({
            component: z.string().optional(),
            msg: z.string().optional(),
            textRange: z.looseObject({ startLine: z.number() }).optional(),
          }),
        )
        .optional(),
    }),
  )
  .optional();
const issueSchema = z.looseObject({
  key: z.string(),
  component: z.string(),
  message: z.string(),
  rule: z.string(),
  line: z.number().optional(),
  issueStatus: z.string().optional(),
  status: z.string().optional(),
  severity: z.string().optional(),
  type: z.string().optional(),
  effort: z.string().optional(),
  impacts: z.array(z.looseObject({ softwareQuality: z.string(), severity: z.string() })).optional(),
  flows: flowsSchema,
});
const hotspotSchema = z.looseObject({
  key: z.string(),
  message: z.string(),
  status: z.string(),
  line: z.number().optional(),
  component: z.looseObject({ key: z.string(), path: z.string().optional() }).optional(),
  rule: z
    .looseObject({
      key: z.string(),
      vulnerabilityProbability: z.string().optional(),
    })
    .optional(),
  flows: flowsSchema,
});
const taskSchema = z.object({
  task: z.looseObject({
    id: z.string(),
    status: z.enum(["PENDING", "IN_PROGRESS", "SUCCESS", "FAILED", "CANCELED"]),
    analysisId: z.string().optional(),
    errorMessage: z.string().optional(),
  }),
});
const pageSchema = z.looseObject({
  paging: z.object({ total: z.number().int().nonnegative() }),
  components: z.array(keyedSchema).optional(),
  rules: z.array(keyedSchema).optional(),
});

interface PageOptions<T> {
  path: string;
  field: string;
  schema: z.ZodType<T>;
}

interface Report {
  analysisId: string;
  taskId: string;
  projectKey: string;
  exportedAt: string;
  /** Set only when issues link to a reachable server. */
  dashboardUrl?: string;
  issues: z.infer<typeof issueSchema>[];
  rules: z.infer<typeof keyedSchema>[];
  components: z.infer<typeof keyedSchema>[];
  hotspots: z.infer<typeof hotspotSchema>[];
}

const reportDirectory = new URL("../../.sonar-reports/", import.meta.url);

interface LinkedEntry {
  kind: "issue" | "hotspot";
  key: string;
}

/** Builds an entry's page URL. */
type EntryLink = (entry: Readonly<LinkedEntry>) => string;

async function waitForAnalysis(server: Readonly<SonarServer>, taskId: string) {
  console.log("Waiting for SonarQube to process the submitted analysis...");
  for await (const startedAt of setInterval(2_000, Date.now())) {
    const { task } = taskSchema.parse(
      await server.request(`ce/task?id=${encodeURIComponent(taskId)}`),
    );
    if (task.status === "SUCCESS") {
      if (!task.analysisId) {
        throw new Error("Completed analysis is missing its ID.");
      }
      return task.analysisId;
    }
    if (task.status === "FAILED" || task.status === "CANCELED") {
      throw new Error(`Analysis processing ${task.status}: ${task.errorMessage ?? task.id}`);
    }
    if (Date.now() - startedAt > 300_000) {
      break;
    }
  }
  throw new Error("Analysis processing timed out.");
}

async function fetchPages<T>(server: Readonly<SonarServer>, options: Readonly<PageOptions<T>>) {
  const items: T[] = [];
  const components = new Map<string, z.infer<typeof keyedSchema>>();
  const rules = new Map<string, z.infer<typeof keyedSchema>>();
  for (let page = 1; ; page++) {
    // Sequential, to limit load on the local SonarQube server.
    // oxlint-disable-next-line no-await-in-loop
    const result = pageSchema.parse(await server.request(`${options.path}&ps=500&p=${page}`));
    const batch = z.array(options.schema).parse(result[options.field]);
    items.push(...batch);
    for (const component of result.components ?? []) {
      components.set(component.key, component);
    }
    for (const rule of result.rules ?? []) {
      rules.set(rule.key, rule);
    }
    if (items.length >= result.paging.total) {
      return {
        items,
        components: [...components.values()],
        rules: [...rules.values()],
      };
    }
    if (batch.length === 0) {
      throw new Error(`SonarQube returned an incomplete ${options.field} listing.`);
    }
  }
}

function escapeMarkdown(value: string | number | undefined) {
  return String(value ?? "")
    .replace(/[\\`*_{}[\]<>#|]/g, String.raw`\$&`)
    .replace(/\r?\n/g, " ");
}

function link(label: string, url: string | undefined) {
  return url === undefined ? [] : [`- [${label}](${url})`];
}

function markdown(report: Readonly<Report>, linkTo?: EntryLink) {
  const lines = [
    "# Housekeeping SonarQube report",
    "",
    `Exported: ${report.exportedAt}`,
    "",
    `Analysis: ${report.analysisId}`,
    "",
    `Issues: ${report.issues.length}. Security hotspots: ${report.hotspots.length}.`,
    "",
    "This snapshot lists the issues in the scanned code. Security hotspots require review and are listed separately.",
    "",
    "## Issues",
    "",
  ];
  for (const issue of report.issues) {
    const file = issue.component;
    const line = issue.line ? `:${issue.line}` : "";
    lines.push(
      `### ${escapeMarkdown(file)}${line}`,
      "",
      escapeMarkdown(issue.message),
      "",
      `- Rule: ${escapeMarkdown(issue.rule)}`,
      `- Status: ${escapeMarkdown(issue.issueStatus ?? issue.status)}`,
      `- Severity: ${escapeMarkdown(issue.severity ?? "See impacts")}`,
      `- Type: ${escapeMarkdown(issue.type ?? "See impacts")}`,
      `- Effort: ${escapeMarkdown(issue.effort ?? "Unspecified")}`,
      ...link("View issue", linkTo?.({ kind: "issue", key: issue.key })),
    );
    for (const impact of issue.impacts ?? []) {
      lines.push(
        `- Impact: ${escapeMarkdown(impact.softwareQuality)} / ${escapeMarkdown(impact.severity)}`,
      );
    }
    for (const flow of issue.flows ?? []) {
      for (const location of flow.locations ?? []) {
        lines.push(
          `- Related location: ${escapeMarkdown(location.component)}:${location.textRange?.startLine ?? "?"} — ${escapeMarkdown(location.msg)}`,
        );
      }
    }
    lines.push("");
  }
  if (report.issues.length === 0) {
    lines.push("No issues found.", "");
  }
  lines.push("## Security hotspots", "");
  for (const hotspot of report.hotspots) {
    lines.push(
      `### ${escapeMarkdown(hotspot.component?.path ?? hotspot.component?.key ?? hotspot.key)}:${hotspot.line ?? "?"}`,
      "",
      escapeMarkdown(hotspot.message),
      "",
      `- Rule: ${escapeMarkdown(hotspot.rule?.key)}`,
      `- Status: ${escapeMarkdown(hotspot.status)}`,
      `- Review priority: ${escapeMarkdown(hotspot.rule?.vulnerabilityProbability)}`,
      ...link("View hotspot", linkTo?.({ kind: "hotspot", key: hotspot.key })),
      "",
    );
  }
  if (report.hotspots.length === 0) {
    lines.push("No security hotspots found.", "");
  }
  return lines.join("\n");
}

/** A path from the repository root, not under the project key. */
function withoutProject(component: string) {
  const prefix = `${LOCAL_PROJECT_KEY}:`;
  return component.startsWith(prefix) ? component.slice(prefix.length) : component;
}

function relativeFlows(flows: z.infer<typeof flowsSchema>) {
  return flows?.map((flow) => ({
    ...flow,
    locations: flow.locations?.map((location) => ({
      ...location,
      component: location.component && withoutProject(location.component),
    })),
  }));
}

export interface ExportOptions {
  server: SonarServer;
  taskId: string;
  /** Link issues to the dashboard, for a server kept running after the scan. */
  linkDashboard: boolean;
}

/**
 * Waits for the scan's processing, then writes every issue and hotspot to
 * `issues.json` and `issues.md`.
 */
export async function exportReport({
  server,
  taskId,
  linkDashboard,
}: Readonly<ExportOptions>): Promise<void> {
  const analysisId = await waitForAnalysis(server, taskId);
  const issues = await fetchPages(server, {
    path: `issues/search?components=${LOCAL_PROJECT_KEY}&additionalFields=_all`,
    field: "issues",
    schema: issueSchema,
  });
  const hotspots = await fetchPages(server, {
    path: `hotspots/search?project=${LOCAL_PROJECT_KEY}`,
    field: "hotspots",
    schema: keyedSchema,
  });
  const hotspotDetails = await Promise.all(
    hotspots.items.map(async (hotspot) =>
      hotspotSchema.parse(
        await server.request(`hotspots/show?hotspot=${encodeURIComponent(hotspot.key)}`),
      ),
    ),
  );
  const report: Report = {
    projectKey: LOCAL_PROJECT_KEY,
    exportedAt: new Date().toISOString(),
    analysisId,
    taskId,
    ...(linkDashboard ? { dashboardUrl: `${server.url}/dashboard?id=${LOCAL_PROJECT_KEY}` } : {}),
    issues: issues.items.map((issue) => ({
      ...issue,
      component: withoutProject(issue.component),
      flows: relativeFlows(issue.flows),
    })),
    rules: issues.rules,
    components: issues.components.map((component) => ({
      ...component,
      key: withoutProject(component.key),
    })),
    hotspots: hotspotDetails.map((hotspot) => ({
      ...hotspot,
      component: hotspot.component && {
        ...hotspot.component,
        key: withoutProject(hotspot.component.key),
      },
      flows: relativeFlows(hotspot.flows),
    })),
  };
  const pages = {
    issue: { path: "project/issues", param: "issues" },
    hotspot: { path: "security_hotspots", param: "hotspots" },
  };
  const linkTo: EntryLink | undefined = linkDashboard
    ? ({ kind, key }) =>
        `${server.url}/${pages[kind].path}?id=${LOCAL_PROJECT_KEY}&${pages[kind].param}=${encodeURIComponent(key)}`
    : undefined;
  await mkdir(reportDirectory, { recursive: true });
  await writeFile(new URL("issues.json", reportDirectory), `${JSON.stringify(report, null, 2)}\n`);
  await writeFile(new URL("issues.md", reportDirectory), markdown(report, linkTo));
  console.log(
    `Exported ${report.issues.length} issues and ${report.hotspots.length} security hotspots to .sonar-reports/issues.json and .sonar-reports/issues.md.`,
  );
}
