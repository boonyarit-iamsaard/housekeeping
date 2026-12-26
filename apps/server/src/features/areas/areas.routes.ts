import type { Database } from "@housekeeping/database/connection";
import { areas, entries } from "@housekeeping/database/domain";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { describeRoute, resolver } from "hono-openapi";
import * as z from "zod";
import type { AuthenticatedEnv } from "../../core/auth/session.ts";
import { describeProblemResponse } from "../../core/http/openapi.ts";
import { isPgUniqueViolation } from "../../core/http/pg-errors.ts";
import {
  createProblemResponse,
  getProblemOptionsForStatus,
} from "../../core/http/problem-details.ts";
import {
  createCommandMiddleware,
  createResourceParamMiddleware,
} from "../../core/http/request-validation.ts";

export const areaSummarySchema = z
  .object({
    id: z.string().uuid(),
    name: z.string(),
    isProtected: z.boolean(),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
  })
  .meta({ id: "Area" });

export const areaListResponseSchema = z
  .object({
    items: z.array(areaSummarySchema),
  })
  .meta({ id: "AreaListResponse" });

export const areaIdParamSchema = z.object({
  id: z.string().uuid(),
});

const areaNameSchema = z
  .string()
  .transform((value) => value.trim())
  .pipe(z.string().min(1).max(100));

export const createAreaRequestSchema = z
  .object({
    name: areaNameSchema,
  })
  .meta({ id: "CreateAreaRequest" });

export const updateAreaRequestSchema = z
  .object({
    name: areaNameSchema,
  })
  .meta({ id: "UpdateAreaRequest" });

export const deleteAreaResponseSchema = z
  .object({
    deletedId: z.string().uuid(),
    reassignedToAreaId: z.string().uuid(),
    reassignedCount: z.number().int().min(0),
  })
  .meta({ id: "DeleteAreaResponse" });

function serializeArea(
  row: Readonly<{
    id: string;
    name: string;
    isProtected: boolean;
    createdAt: Date;
    updatedAt: Date;
  }>,
) {
  return {
    id: row.id,
    name: row.name,
    isProtected: row.isProtected,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function createAreasRoutes(db?: Database): Hono<AuthenticatedEnv> {
  return new Hono<AuthenticatedEnv>()
    .get(
      "/",
      describeRoute({
        operationId: "listAreas",
        summary: "List the signed-in owner's Areas",
        tags: ["Areas"],
        responses: {
          200: {
            description: "List of Areas ordered with protected Personal first",
            content: { "application/json": { schema: resolver(areaListResponseSchema) } },
          },
          401: describeProblemResponse(401),
        },
      }),
      async (c) => {
        if (db === undefined) {
          throw new Error("Database is not configured");
        }
        const userId = c.get("session").user.id;
        const rows = await db
          .select({
            id: areas.id,
            name: areas.name,
            isProtected: areas.isProtected,
            createdAt: areas.createdAt,
            updatedAt: areas.updatedAt,
          })
          .from(areas)
          .where(eq(areas.userId, userId))
          .orderBy(desc(areas.isProtected), asc(sql`lower(${areas.name})`), asc(areas.id));

        return c.json({ items: rows.map(serializeArea) }, 200);
      },
    )
    .post(
      "/",
      describeRoute({
        operationId: "createArea",
        summary: "Create a custom Area",
        tags: ["Areas"],
        responses: {
          201: {
            description: "Area created",
            headers: { Location: { schema: { type: "string" } } },
            content: { "application/json": { schema: resolver(areaSummarySchema) } },
          },
          401: describeProblemResponse(401),
          409: describeProblemResponse(409),
          422: describeProblemResponse(422),
        },
      }),
      createCommandMiddleware<typeof createAreaRequestSchema, AuthenticatedEnv>(
        createAreaRequestSchema,
      ),
      async (c) => {
        if (db === undefined) {
          throw new Error("Database is not configured");
        }
        const userId = c.get("session").user.id;
        const { name } = c.req.valid("json");

        try {
          const [row] = await db
            .insert(areas)
            .values({ userId, name, isProtected: false })
            .returning({
              id: areas.id,
              name: areas.name,
              isProtected: areas.isProtected,
              createdAt: areas.createdAt,
              updatedAt: areas.updatedAt,
            });

          if (row === undefined) {
            throw new Error("Failed to insert area");
          }

          c.header("Location", `/v1/areas/${row.id}`);
          return c.json(serializeArea(row), 201);
        } catch (error: unknown) {
          if (isPgUniqueViolation(error)) {
            return createProblemResponse(c, {
              ...getProblemOptionsForStatus(409),
              detail: "An Area with that name already exists.",
            });
          }
          throw error;
        }
      },
    )
    .patch(
      "/:id",
      describeRoute({
        operationId: "updateArea",
        summary: "Rename a non-protected Area",
        tags: ["Areas"],
        responses: {
          200: {
            description: "Area updated",
            content: { "application/json": { schema: resolver(areaSummarySchema) } },
          },
          401: describeProblemResponse(401),
          404: describeProblemResponse(404),
          409: describeProblemResponse(409),
          422: describeProblemResponse(422),
        },
      }),
      createResourceParamMiddleware<typeof areaIdParamSchema, AuthenticatedEnv>(areaIdParamSchema),
      createCommandMiddleware<typeof updateAreaRequestSchema, AuthenticatedEnv>(
        updateAreaRequestSchema,
      ),
      async (c) => {
        if (db === undefined) {
          throw new Error("Database is not configured");
        }
        const userId = c.get("session").user.id;
        const { id } = c.req.valid("param");
        const { name } = c.req.valid("json");

        const [existing] = await db
          .select({
            id: areas.id,
            isProtected: areas.isProtected,
          })
          .from(areas)
          .where(and(eq(areas.id, id), eq(areas.userId, userId)))
          .limit(1);

        if (existing === undefined) {
          return createProblemResponse(c, getProblemOptionsForStatus(404));
        }

        if (existing.isProtected) {
          return createProblemResponse(c, {
            ...getProblemOptionsForStatus(409),
            detail: "Personal is protected and cannot be renamed.",
          });
        }

        try {
          const [updated] = await db
            .update(areas)
            .set({ name, updatedAt: new Date() })
            .where(and(eq(areas.id, id), eq(areas.userId, userId)))
            .returning({
              id: areas.id,
              name: areas.name,
              isProtected: areas.isProtected,
              createdAt: areas.createdAt,
              updatedAt: areas.updatedAt,
            });

          if (updated === undefined) {
            return createProblemResponse(c, getProblemOptionsForStatus(404));
          }

          return c.json(serializeArea(updated), 200);
        } catch (error: unknown) {
          if (isPgUniqueViolation(error)) {
            return createProblemResponse(c, {
              ...getProblemOptionsForStatus(409),
              detail: "An Area with that name already exists.",
            });
          }
          throw error;
        }
      },
    )
    .delete(
      "/:id",
      describeRoute({
        operationId: "deleteArea",
        summary: "Delete a non-protected Area and reassign its entries to Personal",
        tags: ["Areas"],
        responses: {
          200: {
            description: "Area deleted and entries reassigned to Personal",
            content: { "application/json": { schema: resolver(deleteAreaResponseSchema) } },
          },
          401: describeProblemResponse(401),
          404: describeProblemResponse(404),
          409: describeProblemResponse(409),
        },
      }),
      createResourceParamMiddleware<typeof areaIdParamSchema, AuthenticatedEnv>(areaIdParamSchema),
      async (c) => {
        if (db === undefined) {
          throw new Error("Database is not configured");
        }
        const userId = c.get("session").user.id;
        const { id } = c.req.valid("param");

        const result = await db.transaction(async (tx) => {
          const [target] = await tx
            .select({ id: areas.id, isProtected: areas.isProtected })
            .from(areas)
            .where(and(eq(areas.id, id), eq(areas.userId, userId)))
            .limit(1);

          if (target === undefined) {
            return { kind: "not-found" as const };
          }
          if (target.isProtected) {
            return { kind: "protected" as const };
          }

          const [personal] = await tx
            .select({ id: areas.id })
            .from(areas)
            .where(and(eq(areas.userId, userId), eq(areas.isProtected, true)))
            .limit(1);

          if (personal === undefined) {
            throw new Error("Protected Personal area not found");
          }

          const reassigned = await tx
            .update(entries)
            .set({ areaId: personal.id, updatedAt: new Date() })
            .where(and(eq(entries.userId, userId), eq(entries.areaId, id)))
            .returning({ id: entries.id });

          await tx.delete(areas).where(and(eq(areas.id, id), eq(areas.userId, userId)));

          return {
            kind: "deleted" as const,
            deletedId: id,
            reassignedToAreaId: personal.id,
            reassignedCount: reassigned.length,
          };
        });

        if (result.kind === "not-found") {
          return createProblemResponse(c, getProblemOptionsForStatus(404));
        }
        if (result.kind === "protected") {
          return createProblemResponse(c, {
            ...getProblemOptionsForStatus(409),
            detail: "Personal is protected and cannot be deleted.",
          });
        }

        return c.json(
          {
            deletedId: result.deletedId,
            reassignedToAreaId: result.reassignedToAreaId,
            reassignedCount: result.reassignedCount,
          },
          200,
        );
      },
    );
}
