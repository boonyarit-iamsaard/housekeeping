import { Validator } from "@seriousme/openapi-schema-validator";
import { describe, expect, it, vi } from "vitest";
import type * as z from "zod";
import { healthResponseSchema } from "../../features/health/health.routes.ts";
import { signUpResponseSchema } from "../../features/sign-up/sign-up.routes.ts";
import { createUnitTestApp } from "../../testing/create-unit-test-app.ts";
import type { DocumentedOperation, DocumentedPaths } from "../../testing/openapi-document.ts";
import {
  documentedOperation,
  fetchDocument,
  publishedOperationIds,
} from "../../testing/openapi-document.ts";
import { OPENAPI_DOCUMENT_PATH } from "./openapi.ts";
import { problemDetailsSchema } from "./problem-details.ts";

function toOpenApiPath(honoPath: string): string {
  return honoPath.replaceAll(/:(\w+)/g, "{$1}");
}

function listUndocumentedRoutes(
  routes: readonly { method: string; path: string }[],
  paths: DocumentedPaths,
): string[] {
  const undocumented = new Set<string>();

  for (const route of routes) {
    if (route.method === "ALL" || route.path === OPENAPI_DOCUMENT_PATH) {
      continue;
    }

    const operation = paths[toOpenApiPath(route.path)]?.[route.method.toLowerCase()];
    if (operation === undefined) {
      undocumented.add(`${route.method} ${route.path}`);
    }
  }

  return [...undocumented];
}

interface DocumentedResponseExpectation {
  response: Response;
  operation: DocumentedOperation;
  schema: z.ZodType;
}

async function expectResponseToSatisfyDocumentation({
  response,
  operation,
  schema,
}: Readonly<DocumentedResponseExpectation>): Promise<void> {
  const documented = operation.responses[String(response.status)];
  expect(documented).toBeDefined();

  const entry = Object.entries(documented.content ?? {})[0];
  expect(entry).toBeDefined();
  const [mediaType, media] = entry;
  expect(response.headers.get("content-type")).toContain(mediaType);
  expect(media.schema.$ref).toBe(`#/components/schemas/${schema.meta()?.id}`);
  expect(schema.safeParse(await response.json()).success).toBe(true);
}

describe("OpenAPI document", () => {
  it("serves a valid OpenAPI 3.1 document", async () => {
    const response = await createUnitTestApp().request(OPENAPI_DOCUMENT_PATH);
    const document = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(document.openapi).toBe("3.1.0");

    const validation = await new Validator().validate(document);
    expect(validation.errors).toBeUndefined();
    expect(validation.valid).toBe(true);
  });

  it("documents every registered route and detects undocumented ones", async () => {
    const app = createUnitTestApp();
    const document = await fetchDocument(app);

    expect(listUndocumentedRoutes(app.routes, document.paths)).toEqual([]);
    expect(publishedOperationIds(document).sort()).toEqual([
      "batchUpdateEntries",
      "createArea",
      "createEntry",
      "deleteArea",
      "deleteEntry",
      "deleteTag",
      "getEntry",
      "getEntryCounts",
      "getHealth",
      "getSignUpStatus",
      "listAreas",
      "listEntries",
      "listTags",
      "updateArea",
      "updateEntry",
      "updateTag",
    ]);

    const appWithUndocumented = createUnitTestApp();
    appWithUndocumented.get("/undocumented", (c) => c.json({ ok: true }));
    expect(listUndocumentedRoutes(appWithUndocumented.routes, document.paths)).toEqual([
      "GET /undocumented",
    ]);
  });

  it("returns health, sign-up, and fault responses matching their documented schemas", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      const app = createUnitTestApp();
      app.get("/documented-fault", () => {
        throw new Error("unexpected");
      });
      const document = await fetchDocument(app);

      const healthOp = documentedOperation(document, { method: "get", path: "/health" });
      await expectResponseToSatisfyDocumentation({
        response: await app.request("/health"),
        operation: healthOp,
        schema: healthResponseSchema,
      });
      await expectResponseToSatisfyDocumentation({
        response: await app.request("/documented-fault"),
        operation: healthOp,
        schema: problemDetailsSchema,
      });

      const signUpOp = documentedOperation(document, { method: "get", path: "/sign-up" });
      await expectResponseToSatisfyDocumentation({
        response: await app.request("/sign-up"),
        operation: signUpOp,
        schema: signUpResponseSchema,
      });
    } finally {
      consoleError.mockRestore();
    }
  });
});
