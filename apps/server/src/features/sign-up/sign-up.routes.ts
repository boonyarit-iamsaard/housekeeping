import { Hono } from "hono";
import { describeResponse, describeRoute } from "hono-openapi";
import * as z from "zod";
import type { AppEnv } from "../../core/http/request-context.ts";

export const signUpResponseSchema = z
  .object({ signUp: z.enum(["open", "closed"]) })
  .meta({ id: "SignUpStatus" });

export interface SignUpRoutesOptions {
  signUpEnabled: boolean;
}

export function createSignUpRoutes({ signUpEnabled }: Readonly<SignUpRoutesOptions>): Hono<AppEnv> {
  const response = {
    signUp: signUpEnabled ? "open" : "closed",
  } as const;

  return new Hono<AppEnv>().get(
    "/sign-up",
    describeRoute({
      operationId: "getSignUpStatus",
      summary: "Check whether sign-up is open",
      tags: ["Auth"],
    }),
    describeResponse((c) => c.json(response, 200), {
      200: {
        description: "Current sign-up status",
        content: { "application/json": { vSchema: signUpResponseSchema } },
      },
    }),
  );
}
