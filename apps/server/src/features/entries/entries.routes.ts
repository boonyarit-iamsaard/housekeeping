import { createHash } from "node:crypto";
import type { Database } from "@housekeeping/database/connection";
import { creationReceipts, entries } from "@housekeeping/database/domain";
import { formatEntryDate, isClosedEntryStatus, parseEntryDate } from "@housekeeping/domain/entry";
import { and, eq } from "drizzle-orm";
import { Hono } from "hono";
import { describeRoute, resolver } from "hono-openapi";
import type { AuthenticatedEnv } from "../../core/auth/session.ts";
import { describeProblemResponse } from "../../core/http/openapi.ts";
import { isPgUniqueViolation } from "../../core/http/pg-errors.ts";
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
  countEntries,
  findEntryById,
  findUserArea,
  listEntriesForView,
  syncEntryTags,
} from "./entries.repository.ts";
import type { EntryResponse } from "./entries.schemas.ts";
import {
  createEntryRequestSchema,
  decodeEntriesCursor,
  entryCountsResponseSchema,
  entryIdParamSchema,
  entryListResponseSchema,
  entrySchema,
  getEntryCountsQuerySchema,
  getEntryQuerySchema,
  listEntriesQuerySchema,
  parseStatusFilter,
  updateEntryRequestSchema,
} from "./entries.schemas.ts";

function hashCreatePayload(payload: Readonly<Record<string, unknown>>): string {
  const keys = Object.keys(payload).sort();
  const canonical: Record<string, unknown> = {};
  for (const key of keys) {
    canonical[key] = payload[key];
  }
  return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
}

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
          const { view, today, includeClosed, status, type, areaId, tagId, q, cursor, limit } =
            c.req.valid("query");
          const result = await listEntriesForView(db, {
            userId: c.get("session").user.id,
            view,
            today,
            includeClosed,
            statuses: status === undefined ? undefined : (parseStatusFilter(status) ?? undefined),
            type,
            areaId,
            tagId,
            q,
            cursor: cursor === undefined ? undefined : (decodeEntriesCursor(cursor) ?? undefined),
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
          const userId = c.get("session").user.id;
          const input = c.req.valid("json");
          const parsedKey = parseIdempotencyKey(c.req.header("Idempotency-Key"));
          if (parsedKey.kind === "invalid") {
            return createProblemResponse(c, {
              ...getProblemOptionsForStatus(400),
              detail: "Idempotency-Key header must be between 1 and 255 non-whitespace characters.",
            });
          }
          const idempotencyKey = parsedKey.kind === "valid" ? parsedKey.value : null;

          const requestHash =
            idempotencyKey === null
              ? ""
              : hashCreatePayload({
                  title: input.title,
                  body: input.body,
                  type: input.type,
                  status: input.status,
                  areaId: input.areaId ?? null,
                  tags: input.tags ?? [],
                  date: input.date,
                  time: input.time,
                  deadline: input.deadline,
                });

          async function lookupReceipt() {
            if (db === undefined || idempotencyKey === null) {
              return undefined;
            }
            const [receipt] = await db
              .select({
                requestHash: creationReceipts.requestHash,
                responseBody: creationReceipts.responseBody,
                location: creationReceipts.location,
              })
              .from(creationReceipts)
              .where(
                and(
                  eq(creationReceipts.userId, userId),
                  eq(creationReceipts.idempotencyKey, idempotencyKey),
                ),
              )
              .limit(1);
            return receipt;
          }

          if (idempotencyKey !== null) {
            const existingReceipt = await lookupReceipt();
            if (existingReceipt !== undefined) {
              if (existingReceipt.requestHash !== requestHash) {
                return createProblemResponse(c, {
                  ...getProblemOptionsForStatus(409),
                  detail: "Idempotency-Key was already used with a different request payload.",
                });
              }
              c.header("Location", existingReceipt.location);
              return c.json(existingReceipt.responseBody as EntryResponse, 201);
            }
          }

          const area = await findUserArea(db, { userId, areaId: input.areaId });
          if (area === null) {
            return createProblemResponse(c, {
              ...getProblemOptionsForStatus(422),
              errors: [{ pointer: "#/areaId", code: "area-not-found" }],
            });
          }

          const parsedDate = input.date === null ? null : parseEntryDate(input.date);
          const closedAt = isClosedEntryStatus(input.status) ? new Date() : null;

          let created: { responseBody: EntryResponse; location: string };
          try {
            created = await db.transaction(async (tx) => {
              const [row] = await tx
                .insert(entries)
                .values({
                  userId,
                  title: input.title,
                  body: input.body,
                  type: input.type,
                  status: input.status,
                  areaId: area.id,
                  dateValue: parsedDate?.dateValue ?? null,
                  datePrecision: parsedDate?.datePrecision ?? null,
                  time: input.time,
                  deadline: input.deadline,
                  closedAt,
                })
                .returning();

              if (row === undefined) {
                throw new Error("Failed to insert entry");
              }

              const syncedTags = await syncEntryTags(tx, {
                userId,
                entryId: row.id,
                tagNames: input.tags ?? [],
                replace: false,
              });

              const responseBody: EntryResponse = {
                id: row.id,
                title: row.title,
                body: row.body,
                type: row.type,
                status: row.status,
                area: { id: area.id, name: area.name },
                tags: syncedTags,
                date: formatEntryDate(row.dateValue, row.datePrecision),
                time: row.time === null ? null : row.time.slice(0, 5),
                deadline: row.deadline,
                daysOverdue: null,
                isStale: false,
                closedAt: row.closedAt === null ? null : row.closedAt.toISOString(),
                createdAt: row.createdAt.toISOString(),
                updatedAt: row.updatedAt.toISOString(),
              };

              const location = `/v1/entries/${row.id}`;
              if (idempotencyKey !== null) {
                await tx.insert(creationReceipts).values({
                  userId,
                  idempotencyKey,
                  requestHash,
                  responseStatus: 201,
                  responseBody,
                  location,
                });
              }

              return { responseBody, location };
            });
          } catch (error: unknown) {
            if (idempotencyKey !== null && isPgUniqueViolation(error)) {
              const concurrentReceipt = await lookupReceipt();
              if (concurrentReceipt !== undefined) {
                if (concurrentReceipt.requestHash !== requestHash) {
                  return createProblemResponse(c, {
                    ...getProblemOptionsForStatus(409),
                    detail: "Idempotency-Key was already used with a different request payload.",
                  });
                }
                c.header("Location", concurrentReceipt.location);
                return c.json(concurrentReceipt.responseBody as EntryResponse, 201);
              }
            }
            throw error;
          }

          c.header("Location", created.location);
          return c.json(created.responseBody, 201);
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
          const entry = await findEntryById(db, {
            userId: c.get("session").user.id,
            entryId: id,
            today,
          });
          if (entry === null) {
            return createProblemResponse(c, getProblemOptionsForStatus(404));
          }
          return c.json(entry, 200);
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
          const userId = c.get("session").user.id;
          const { id } = c.req.valid("param");
          const patch = c.req.valid("json");

          const [existing] = await db
            .select()
            .from(entries)
            .where(and(eq(entries.id, id), eq(entries.userId, userId)))
            .limit(1);

          if (existing === undefined) {
            return createProblemResponse(c, getProblemOptionsForStatus(404));
          }

          if (patch.areaId !== undefined) {
            const targetArea = await findUserArea(db, { userId, areaId: patch.areaId });
            if (targetArea === null) {
              return createProblemResponse(c, {
                ...getProblemOptionsForStatus(422),
                errors: [{ pointer: "#/areaId", code: "area-not-found" }],
              });
            }
          }

          let nextDateValue = existing.dateValue;
          let nextDatePrecision = existing.datePrecision;
          if (patch.date !== undefined) {
            if (patch.date === null) {
              nextDateValue = null;
              nextDatePrecision = null;
            } else {
              const parsed = parseEntryDate(patch.date);
              nextDateValue = parsed?.dateValue ?? null;
              nextDatePrecision = parsed?.datePrecision ?? null;
            }
          }

          let nextTime = existing.time === null ? null : existing.time.slice(0, 5);
          if (patch.time !== undefined) {
            if (patch.time !== null && nextDatePrecision !== "day") {
              return createProblemResponse(c, {
                ...getProblemOptionsForStatus(422),
                errors: [{ pointer: "#/time", code: "invalid-time-date" }],
              });
            }
            nextTime = patch.time;
          } else if (nextDatePrecision !== "day") {
            // Clearing date or switching to month precision without explicit time auto-clears time.
            nextTime = null;
          }

          const nextStatus = patch.status ?? existing.status;
          let nextClosedAt = existing.closedAt;
          if (patch.status !== undefined) {
            const wasClosed = isClosedEntryStatus(existing.status);
            const willBeClosed = isClosedEntryStatus(nextStatus);
            if (!wasClosed && willBeClosed) {
              nextClosedAt = new Date();
            } else if (wasClosed && !willBeClosed) {
              nextClosedAt = null;
            }
          }

          const updated = await db.transaction(async (tx) => {
            await tx
              .update(entries)
              .set({
                title: patch.title ?? existing.title,
                body: patch.body ?? existing.body,
                type: patch.type ?? existing.type,
                status: nextStatus,
                areaId: patch.areaId ?? existing.areaId,
                dateValue: nextDateValue,
                datePrecision: nextDatePrecision,
                time: nextTime,
                deadline: patch.deadline === undefined ? existing.deadline : patch.deadline,
                closedAt: nextClosedAt,
                updatedAt: new Date(),
              })
              .where(and(eq(entries.id, id), eq(entries.userId, userId)));

            if (patch.tags !== undefined) {
              await syncEntryTags(tx, {
                userId,
                entryId: id,
                tagNames: patch.tags,
                replace: true,
              });
            }

            return findEntryById(tx, { userId, entryId: id });
          });

          if (updated === null) {
            return createProblemResponse(c, getProblemOptionsForStatus(404));
          }
          return c.json(updated, 200);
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
          const userId = c.get("session").user.id;
          const { id } = c.req.valid("param");

          const deleted = await db
            .delete(entries)
            .where(and(eq(entries.id, id), eq(entries.userId, userId)))
            .returning({ id: entries.id });

          if (deleted.length === 0) {
            return createProblemResponse(c, getProblemOptionsForStatus(404));
          }
          return c.body(null, 204);
        },
      )
  );
}
