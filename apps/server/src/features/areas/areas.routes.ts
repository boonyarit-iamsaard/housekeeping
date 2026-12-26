import type { Database } from "@housekeeping/database/connection";
import { areas } from "@housekeeping/database/domain";
import { asc, desc, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { describeRoute, resolver } from "hono-openapi";
import * as z from "zod";
import type { AuthenticatedEnv } from "../../core/auth/session.ts";
import { describeProblemResponse } from "../../core/http/openapi.ts";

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

export function createAreasRoutes(db?: Database): Hono<AuthenticatedEnv> {
  return new Hono<AuthenticatedEnv>().get(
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

      return c.json(
        {
          items: rows.map((row) => ({
            id: row.id,
            name: row.name,
            isProtected: row.isProtected,
            createdAt: row.createdAt.toISOString(),
            updatedAt: row.updatedAt.toISOString(),
          })),
        },
        200,
      );
    },
  );
}
