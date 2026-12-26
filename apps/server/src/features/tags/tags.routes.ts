import type { Database } from "@housekeeping/database/connection";
import { tags } from "@housekeeping/database/domain";
import { and, asc, eq, sql } from "drizzle-orm";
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

export const tagSummarySchema = z
  .object({
    id: z.string().uuid(),
    name: z.string(),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
  })
  .meta({ id: "Tag" });

export const tagListResponseSchema = z
  .object({
    items: z.array(tagSummarySchema),
  })
  .meta({ id: "TagListResponse" });

export const tagIdParamSchema = z.object({
  id: z.string().uuid(),
});

const tagNameSchema = z
  .string()
  .transform((value) => value.trim())
  .pipe(z.string().min(1).max(100));

export const updateTagRequestSchema = z
  .object({
    name: tagNameSchema,
  })
  .meta({ id: "UpdateTagRequest" });

function serializeTag(
  row: Readonly<{
    id: string;
    name: string;
    createdAt: Date;
    updatedAt: Date;
  }>,
) {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function createTagsRoutes(db?: Database): Hono<AuthenticatedEnv> {
  return new Hono<AuthenticatedEnv>()
    .get(
      "/",
      describeRoute({
        operationId: "listTags",
        summary: "List the signed-in owner's Tags",
        tags: ["Tags"],
        responses: {
          200: {
            description: "List of Tags ordered alphabetically ignoring case",
            content: { "application/json": { schema: resolver(tagListResponseSchema) } },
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
            id: tags.id,
            name: tags.name,
            createdAt: tags.createdAt,
            updatedAt: tags.updatedAt,
          })
          .from(tags)
          .where(eq(tags.userId, userId))
          .orderBy(asc(sql`lower(${tags.name})`), asc(tags.id));

        return c.json({ items: rows.map(serializeTag) }, 200);
      },
    )
    .patch(
      "/:id",
      describeRoute({
        operationId: "updateTag",
        summary: "Rename a Tag",
        tags: ["Tags"],
        responses: {
          200: {
            description: "Tag updated",
            content: { "application/json": { schema: resolver(tagSummarySchema) } },
          },
          401: describeProblemResponse(401),
          404: describeProblemResponse(404),
          409: describeProblemResponse(409),
          422: describeProblemResponse(422),
        },
      }),
      createResourceParamMiddleware<typeof tagIdParamSchema, AuthenticatedEnv>(tagIdParamSchema),
      createCommandMiddleware<typeof updateTagRequestSchema, AuthenticatedEnv>(
        updateTagRequestSchema,
      ),
      async (c) => {
        if (db === undefined) {
          throw new Error("Database is not configured");
        }
        const userId = c.get("session").user.id;
        const { id } = c.req.valid("param");
        const { name } = c.req.valid("json");

        try {
          const [updated] = await db
            .update(tags)
            .set({ name, updatedAt: new Date() })
            .where(and(eq(tags.id, id), eq(tags.userId, userId)))
            .returning({
              id: tags.id,
              name: tags.name,
              createdAt: tags.createdAt,
              updatedAt: tags.updatedAt,
            });

          if (updated === undefined) {
            return createProblemResponse(c, getProblemOptionsForStatus(404));
          }

          return c.json(serializeTag(updated), 200);
        } catch (error: unknown) {
          if (isPgUniqueViolation(error)) {
            return createProblemResponse(c, {
              ...getProblemOptionsForStatus(409),
              detail: "A Tag with that name already exists.",
            });
          }
          throw error;
        }
      },
    )
    .delete(
      "/:id",
      describeRoute({
        operationId: "deleteTag",
        summary: "Delete a Tag and detach it from all entries",
        tags: ["Tags"],
        responses: {
          204: { description: "Tag deleted" },
          401: describeProblemResponse(401),
          404: describeProblemResponse(404),
        },
      }),
      createResourceParamMiddleware<typeof tagIdParamSchema, AuthenticatedEnv>(tagIdParamSchema),
      async (c) => {
        if (db === undefined) {
          throw new Error("Database is not configured");
        }
        const userId = c.get("session").user.id;
        const { id } = c.req.valid("param");

        const deleted = await db
          .delete(tags)
          .where(and(eq(tags.id, id), eq(tags.userId, userId)))
          .returning({ id: tags.id });

        if (deleted.length === 0) {
          return createProblemResponse(c, getProblemOptionsForStatus(404));
        }

        return c.body(null, 204);
      },
    );
}
