import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { AlertCircle } from "lucide-react";
import type { SubmitEvent } from "react";
import { useRef, useState } from "react";
import { AuthFolder } from "@/components/auth-folder";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/core/auth/client";
import { getAuthErrorMessage } from "@/core/auth/error-message";
import { resetSessionCache } from "@/core/auth/session";
import { cn } from "@/core/ui/cn";
import { useDocumentTitle } from "@/core/ui/document-title";

export const Route = createFileRoute("/_auth/sign-up")({
  component: SignUpPage,
});

function SignUpPage() {
  const { queryClient, signUpStatus } = Route.useRouteContext();
  useDocumentTitle(signUpStatus === "closed" ? "Sign up closed" : "Create account");
  const navigate = useNavigate();
  const router = useRouter();
  const contentRef = useRef<HTMLDivElement>(null);
  const [checking, setChecking] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (signUpStatus === "closed") {
    return (
      <AuthFolder
        title="Sign up closed"
        description="New accounts are turned off right now. If you already have one, you can still sign in."
        side="right"
        color="bg-folder-done"
      >
        <Link
          to="/sign-in"
          className={cn(buttonVariants({ variant: "outline" }), "h-11 w-full md:h-9")}
        >
          Back to sign in
        </Link>
      </AuthFolder>
    );
  }

  async function handleCheckAgain() {
    setChecking(true);
    await router.invalidate({ sync: true });
    setChecking(false);
    // The focus is nowhere once the form has taken the button's place.
    if (document.activeElement === document.body) {
      contentRef.current?.focus();
    }
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const { error } = await authClient.signUp.email({ name, email, password });
      if (error) {
        setErrorMessage(
          getAuthErrorMessage(error, "Could not create your account. Please try again."),
        );
        return;
      }
      resetSessionCache(queryClient);
      await navigate({ to: "/today", replace: true });
    } catch {
      setErrorMessage("Could not reach the server to create your account. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthFolder title="Create account" description="Set up your Housekeeping account." side="right">
      <div ref={contentRef} tabIndex={-1} className="outline-none">
        {signUpStatus === "unknown" ? (
          <div className="space-y-4">
            <Alert>
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>Could not check whether sign-up is open.</span>
            </Alert>
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full md:h-9"
              focusableWhenDisabled
              disabled={checking}
              onClick={handleCheckAgain}
            >
              {checking ? "Checking…" : "Try again"}
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMessage ? (
              <Alert>
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{errorMessage}</span>
              </Alert>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="sign-up-name">Name</Label>
              <Input
                id="sign-up-name"
                name="name"
                type="text"
                autoComplete="name"
                required
                className="h-11 md:h-9"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sign-up-email">Email</Label>
              <Input
                id="sign-up-email"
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
              <Label htmlFor="sign-up-password">Password</Label>
              <Input
                id="sign-up-password"
                name="password"
                type="password"
                autoComplete="new-password"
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
              {submitting ? "Creating account…" : "Create account"}
            </Button>
          </form>
        )}
      </div>

      <p className="mt-4 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link to="/sign-in" className="font-medium text-foreground underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </AuthFolder>
  );
}
