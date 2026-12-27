import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import type { SubmitEvent } from "react";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/core/auth/client";
import { resetSessionCache } from "@/core/auth/session";
import { readSignUp } from "@/core/auth/sign-up";

export const Route = createFileRoute("/_auth/sign-in")({
  loader: async ({ context }) => {
    const signUpStatus = await readSignUp(context.queryClient);
    return { signUpStatus };
  },
  component: SignInPage,
});

function SignInPage() {
  const { signUpStatus } = Route.useLoaderData();
  const { queryClient } = Route.useRouteContext();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const { error } = await authClient.signIn.email({ email, password });
      if (error) {
        setErrorMessage(error.message ?? error.statusText ?? "Sign in failed.");
        return;
      }
      resetSessionCache(queryClient);
      await navigate({ to: "/today", replace: true });
    } catch {
      setErrorMessage("Could not reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
        <CardDescription>Access your Housekeeping workspace.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMessage ? <Alert>{errorMessage}</Alert> : null}

          <div className="space-y-1.5">
            <Label htmlFor="sign-in-email">Email</Label>
            <Input
              id="sign-in-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sign-in-password">Password</Label>
            <Input
              id="sign-in-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? "Signing in..." : "Sign in"}
          </Button>
        </form>

        {signUpStatus === "open" ? (
          <p className="mt-4 text-center text-sm text-muted-foreground">
            Need an account?{" "}
            <Link
              to="/sign-up"
              className="font-medium text-foreground underline underline-offset-4"
            >
              Create one
            </Link>
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
