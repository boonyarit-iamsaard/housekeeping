import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertCircle } from "lucide-react";
import type { SubmitEvent } from "react";
import { useState } from "react";
import { AuthFolder } from "@/components/auth-folder";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/core/auth/client";
import { getAuthErrorMessage } from "@/core/auth/error-message";
import { resetSessionCache } from "@/core/auth/session";
import { useDocumentTitle } from "@/core/ui/document-title";

export const Route = createFileRoute("/_auth/sign-in")({
  component: SignInPage,
});

function SignInPage() {
  useDocumentTitle("Sign in");
  const { queryClient, signUpStatus } = Route.useRouteContext();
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
        setErrorMessage(getAuthErrorMessage(error, "Could not sign you in. Please try again."));
        return;
      }
      resetSessionCache(queryClient);
      await navigate({ to: "/today", replace: true });
    } catch {
      setErrorMessage("Could not reach the server to sign you in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthFolder title="Sign in" description="Sign in to your Housekeeping account." side="left">
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMessage ? (
          <Alert>
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{errorMessage}</span>
          </Alert>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="sign-in-email">Email</Label>
          <Input
            id="sign-in-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="h-11 md:h-9"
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
            className="h-11 md:h-9"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>

        <Button
          type="submit"
          className="h-11 w-full md:h-9"
          focusableWhenDisabled
          disabled={submitting}
        >
          {submitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      {signUpStatus !== "closed" ? (
        <p className="mt-4 text-center text-sm text-muted-foreground">
          Need an account?{" "}
          <Link to="/sign-up" className="font-medium text-foreground underline underline-offset-4">
            Create one
          </Link>
        </p>
      ) : null}
    </AuthFolder>
  );
}
