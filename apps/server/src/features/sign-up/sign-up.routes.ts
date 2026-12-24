import { Hono } from "hono";

export interface SignUpRoutesOptions {
  signUpEnabled: boolean;
}

export function createSignUpRoutes({ signUpEnabled }: Readonly<SignUpRoutesOptions>): Hono {
  const response = {
    signUp: signUpEnabled ? "open" : "closed",
  } as const;

  return new Hono().get("/sign-up", (c) => c.json(response, 200));
}
