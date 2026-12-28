import type { Database } from "@housekeeping/database/connection";
import type { Context } from "hono";
import { Hono } from "hono";
import { describeRoute, resolver } from "hono-openapi";
import type { AuthenticatedEnv } from "../../core/auth/session.ts";
import { describeProblemResponse } from "../../core/http/openapi.ts";
import {
  createProblemResponse,
  getProblemOptionsForStatus,
} from "../../core/http/problem-details.ts";
import {
  createCommandMiddleware,
  createQueryMiddleware,
  createResourceParamMiddleware,
} from "../../core/http/request-validation.ts";
import {
  batchUpdateEntriesRequestSchema,
  batchUpdateEntriesResponseSchema,
  createEntryRequestSchema,
  entryCountsResponseSchema,
  entryIdParamSchema,
  entryListResponseSchema,
  entrySchema,
  getEntryCountsQuerySchema,
  getEntryQuerySchema,
  listEntriesQuerySchema,
  updateEntryRequestSchema,
} from "./entries.schemas.ts";
import type { BatchEntryError, EntryError } from "./entries.store.ts";
import {
  batchUpdateEntries,
  countEntries,
  createEntry,
  deleteEntry,
  getEntry,
  listEntries,
  updateEntry,
} from "./entries.store.ts";

type ParsedIdempotencyKey =
  | { kind: "absent" }
  | { kind: "invalid" }
  | { kind: "valid"; value: string };

function parseIdempotencyKey(headerValue: string | undefined): ParsedIdempotencyKey {
  if (headerValue === undefined) {
    return { kind: "absent" };
  }
  const trimmed = headerValue.trim();
  if (trimmed.length === 0 || trimmed.length > 255) {
    return { kind: "invalid" };
  }
  return { kind: "valid", value: trimmed };
}

function mapEntryError(c: Context<AuthenticatedEnv>, error: EntryError) {
  switch (error.code) {
    case "not-found":
      return createProblemResponse(c, getProblemOptionsForStatus(404));
    case "area-not-found":
      return createProblemResponse(c, {
        ...getProblemOptionsForStatus(422),
        errors: [{ pointer: "#/areaId", code: "area-not-found" }],
      });
    case "invalid-time-date":
      return createProblemResponse(c, {
        ...getProblemOptionsForStatus(422),
        errors: [{ pointer: "#/time", code: "invalid-time-date" }],
      });
    case "idempotency-conflict":
      return createProblemResponse(c, {
        ...getProblemOptionsForStatus(409),
        detail: "Idempotency-Key was already used with a different request payload.",
      });
    default: {
      const exhaustive: never = error;
      throw new Error(`Unhandled EntryError: ${JSON.stringify(exhaustive)}`);
    }
  }
}

function mapBatchEntryError(c: Context<AuthenticatedEnv>, error: BatchEntryError) {
  switch (error.code) {
    case "not-found":
      return createProblemResponse(c, getProblemOptionsForStatus(404));
    case "invalid-time-date":
      return createProblemResponse(c, {
        ...getProblemOptionsForStatus(422),
        errors: [{ pointer: `#/items/${error.index}/time`, code: "invalid-time-date" }],
      });
    case "duplicate-id":
      return createProblemResponse(c, {
        ...getProblemOptionsForStatus(422),
        errors: [{ pointer: `#/items/${error.index}/id`, code: "duplicate-id" }],
      });
    case "invalid-batch-size":
      return createProblemResponse(c, {
        ...getProblemOptionsForStatus(422),
        errors: [{ pointer: "#/items", code: "invalid-batch-size" }],
      });
    default: {
      const exhaustive: never = error;
      throw new Error(`Unhandled BatchEntryError: ${JSON.stringify(exhaustive)}`);
    }
  }
}

export function createEntriesRoutes(db?: Database): Hono<AuthenticatedEnv> {
  return (
    new Hono<AuthenticatedEnv>()
      // Register /counts BEFORE /:id so Hono never parses "counts" as a UUID.
      .get(
        "/counts",
        describeRoute({
          operationId: "getEntryCounts",
          summary: "Get live Inbox and Stale entry counts",
          tags: ["Entries"],
          responses: {
            200: {
              description: "Live badge counts for Inbox and Stale",
              content: { "application/json": { schema: resolver(entryCountsResponseSchema) } },
            },
            400: describeProblemResponse(400),
            401: describeProblemResponse(401),
          },
        }),
        createQueryMiddleware<typeof getEntryCountsQuerySchema, AuthenticatedEnv>(
          getEntryCountsQuerySchema,
        ),
        async (c) => {
          if (db === undefined) {
            throw new Error("Database is not configured");
          }
          const { today } = c.req.valid("query");
          const counts = await countEntries(db, {
            userId: c.get("session").user.id,
            today,
          });
          return c.json(counts, 200);
        },
      )
      .get(
        "/",
        describeRoute({
          operationId: "listEntries",
          summary: "List entries for a view",
          tags: ["Entries"],
          responses: {
            200: {
              description: "Entries matching the requested view",
              content: { "application/json": { schema: resolver(entryListResponseSchema) } },
            },
            400: describeProblemResponse(400),
            401: describeProblemResponse(401),
          },
        }),
        createQueryMiddleware<typeof listEntriesQuerySchema, AuthenticatedEnv>(
          listEntriesQuerySchema,
        ),
        async (c) => {
          if (db === undefined) {
            throw new Error("Database is not configured");
          }
          const {
            view,
            today,
            start,
            end,
            includeClosed,
            status,
            type,
            areaId,
            tagId,
            q,
            closedFrom,
            closedBefore,
            sort,
            direction,
            cursor,
            limit,
          } = c.req.valid("query");
          const result = await listEntries(db, {
            userId: c.get("session").user.id,
            view,
            today,
            start,
            end,
            includeClosed,
            statuses: status,
            type,
            areaId,
            tagId,
            q,
            closedFrom,
            closedBefore,
            sort:
              sort === undefined || direction === undefined
                ? undefined
                : { column: sort, direction },
            cursor,
            limit,
          });
          return c.json(result, 200);
        },
      )
      .post(
        "/",
        describeRoute({
          operationId: "createEntry",
          summary: "Create a new Entry",
          tags: ["Entries"],
          parameters: [
            {
              in: "header",
              name: "Idempotency-Key",
              required: false,
              schema: { type: "string", minLength: 1, maxLength: 255 },
            },
          ],
          responses: {
            201: {
              description: "Entry created",
              headers: { Location: { schema: { type: "string" } } },
              content: { "application/json": { schema: resolver(entrySchema) } },
            },
            401: describeProblemResponse(401),
            409: describeProblemResponse(409),
            422: describeProblemResponse(422),
          },
        }),
        createCommandMiddleware<typeof createEntryRequestSchema, AuthenticatedEnv>(
          createEntryRequestSchema,
        ),
        async (c) => {
          if (db === undefined) {
            throw new Error("Database is not configured");
          }
          const parsedKey = parseIdempotencyKey(c.req.header("Idempotency-Key"));
          if (parsedKey.kind === "invalid") {
            return createProblemResponse(c, {
              ...getProblemOptionsForStatus(400),
              detail: "Idempotency-Key header must be between 1 and 255 non-whitespace characters.",
            });
          }

          const result = await createEntry(db, {
            userId: c.get("session").user.id,
            input: c.req.valid("json"),
            idempotencyKey: parsedKey.kind === "valid" ? parsedKey.value : null,
          });
          if (!result.ok) {
            return mapEntryError(c, result.error);
          }

          c.header("Location", result.value.location);
          return c.json(result.value.entry, 201);
        },
      )
      .patch(
        "/batch",
        describeRoute({
          operationId: "batchUpdateEntries",
          summary: "Batch update Status, Date, and Time on Entries",
          tags: ["Entries"],
          responses: {
            200: {
              description: "Updated Entries",
              content: {
                "application/json": { schema: resolver(batchUpdateEntriesResponseSchema) },
              },
            },
            401: describeProblemResponse(401),
            404: describeProblemResponse(404),
            422: describeProblemResponse(422),
          },
        }),
        createCommandMiddleware<typeof batchUpdateEntriesRequestSchema, AuthenticatedEnv>(
          batchUpdateEntriesRequestSchema,
        ),
        async (c) => {
          if (db === undefined) {
            throw new Error("Database is not configured");
          }
          const { items } = c.req.valid("json");
          const result = await batchUpdateEntries(db, {
            userId: c.get("session").user.id,
            items,
          });
          if (!result.ok) {
            return mapBatchEntryError(c, result.error);
          }
          return c.json(result.value, 200);
        },
      )
      .get(
        "/:id",
        describeRoute({
          operationId: "getEntry",
          summary: "Get a single Entry by id",
          tags: ["Entries"],
          responses: {
            200: {
              description: "Entry details",
              content: { "application/json": { schema: resolver(entrySchema) } },
            },
            400: describeProblemResponse(400),
            401: describeProblemResponse(401),
            404: describeProblemResponse(404),
          },
        }),
        createResourceParamMiddleware<typeof entryIdParamSchema, AuthenticatedEnv>(
          entryIdParamSchema,
        ),
        createQueryMiddleware<typeof getEntryQuerySchema, AuthenticatedEnv>(getEntryQuerySchema),
        async (c) => {
          if (db === undefined) {
            throw new Error("Database is not configured");
          }
          const { id } = c.req.valid("param");
          const { today } = c.req.valid("query");
          const result = await getEntry(db, {
            userId: c.get("session").user.id,
            entryId: id,
            today,
          });
          if (!result.ok) {
            return mapEntryError(c, result.error);
          }
          return c.json(result.value, 200);
        },
      )
      .patch(
        "/:id",
        describeRoute({
          operationId: "updateEntry",
          summary: "Update an Entry with JSON Merge Patch semantics",
          tags: ["Entries"],
          responses: {
            200: {
              description: "Updated Entry",
              content: { "application/json": { schema: resolver(entrySchema) } },
            },
            401: describeProblemResponse(401),
            404: describeProblemResponse(404),
            422: describeProblemResponse(422),
          },
        }),
        createResourceParamMiddleware<typeof entryIdParamSchema, AuthenticatedEnv>(
          entryIdParamSchema,
        ),
        createCommandMiddleware<typeof updateEntryRequestSchema, AuthenticatedEnv>(
          updateEntryRequestSchema,
        ),
        async (c) => {
          if (db === undefined) {
            throw new Error("Database is not configured");
          }
          const { id } = c.req.valid("param");
          const result = await updateEntry(db, {
            userId: c.get("session").user.id,
            entryId: id,
            patch: c.req.valid("json"),
          });
          if (!result.ok) {
            return mapEntryError(c, result.error);
          }
          return c.json(result.value, 200);
        },
      )
      .delete(
        "/:id",
        describeRoute({
          operationId: "deleteEntry",
          summary: "Permanently delete an Entry",
          tags: ["Entries"],
          responses: {
            204: { description: "Entry deleted" },
            401: describeProblemResponse(401),
            404: describeProblemResponse(404),
          },
        }),
        createResourceParamMiddleware<typeof entryIdParamSchema, AuthenticatedEnv>(
          entryIdParamSchema,
        ),
        async (c) => {
          if (db === undefined) {
            throw new Error("Database is not configured");
          }
          const { id } = c.req.valid("param");
          const result = await deleteEntry(db, {
            userId: c.get("session").user.id,
            entryId: id,
          });
          if (!result.ok) {
            return mapEntryError(c, result.error);
          }
          return c.body(null, 204);
        },
      )
  );
}
