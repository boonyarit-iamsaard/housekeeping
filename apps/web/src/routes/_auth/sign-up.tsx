import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertCircle } from "lucide-react";
import type { SubmitEvent } from "react";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Folder } from "@/components/ui/folder";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/core/auth/client";
import { resetSessionCache } from "@/core/auth/session";
import { readSignUp } from "@/core/auth/sign-up";
import { cn } from "@/core/ui/cn";

export const Route = createFileRoute("/_auth/sign-up")({
  loader: async ({ context }) => {
    const signUpStatus = await readSignUp(context.queryClient);
    return { signUpStatus };
  },
  component: SignUpPage,
});

function SignUpPage() {
  const { signUpStatus } = Route.useLoaderData();
  const { queryClient } = Route.useRouteContext();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (signUpStatus !== "open") {
    return (
      <Folder
        heading="h1"
        tab="Sign up closed"
        color="bg-folder-done"
        tabClassName="ml-auto min-w-1/2 text-base font-extrabold md:min-w-1/2"
        frameClassName="rounded-tr-none"
      >
        <div className="surface-sheet rounded-md px-5 pt-6 pb-5">
          <p className="mb-4 text-sm text-muted-foreground">
            New accounts are turned off right now. If you already have one, you can still sign in.
          </p>
          <Link
            to="/sign-in"
            className={cn(buttonVariants({ variant: "outline" }), "h-11 w-full md:h-9")}
          >
            Back to sign in
          </Link>
        </div>
      </Folder>
    );
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const { error } = await authClient.signUp.email({ name, email, password });
      if (error) {
        setErrorMessage(error.message ?? error.statusText ?? "Sign up failed.");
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
    <Folder
      heading="h1"
      tab="Create account"
      color="bg-folder-planned"
      tabClassName="ml-auto min-w-1/2 text-base font-extrabold md:min-w-1/2"
      frameClassName="rounded-tr-none"
    >
      <div className="surface-sheet rounded-md px-5 pt-6 pb-5">
        <p className="mb-4 text-sm text-muted-foreground">Set up your Housekeeping account.</p>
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

        <p className="mt-4 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link to="/sign-in" className="font-medium text-foreground underline underline-offset-4">
            Sign in
          </Link>
        </p>
      </div>
    </Folder>
  );
}
