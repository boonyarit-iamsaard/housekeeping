import { createFileRoute, Outlet, redirect, useLocation } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Folder } from "@/components/ui/folder";
import { readSession } from "@/core/auth/session";
import { readSignUp } from "@/core/auth/sign-up";
import { cn } from "@/core/ui/cn";

export const Route = createFileRoute("/_auth")({
  beforeLoad: async ({ context }) => {
    // Both pages need it, so it does not wait for the session.
    const signUp = readSignUp(context.queryClient);
    const session = await readSession(context.queryClient);
    if (session) {
      throw redirect({ to: "/today" });
    }
    return { signUpStatus: await signUp };
  },
  pendingMs: 300,
  pendingComponent: AuthPending,
  component: AuthPage,
});

function AuthPage() {
  return (
    <AuthLayout>
      <Outlet />
    </AuthLayout>
  );
}

function AuthLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-3 pb-safe-6 pt-safe-6">
      <div className="w-full max-w-100">
        <p className="mb-6 text-center text-2xl font-extrabold">Housekeeping</p>
        {children}
      </div>
    </main>
  );
}

/** The outline of the page to come, with its tab on the same side. */
function AuthPending() {
  const isSignUp = useLocation({ select: (location) => location.pathname === "/sign-up" });
  return (
    <AuthLayout>
      <p role="status" className="sr-only">
        Loading
      </p>
      <div aria-hidden="true">
        <Folder
          tab={<>&nbsp;</>}
          color="bg-folder-planned"
          tabClassName={cn("min-w-1/2 text-base md:min-w-1/2", isSignUp && "ml-auto")}
          frameClassName={isSignUp ? "rounded-tr-none" : "rounded-tl-none"}
        >
          <div className="surface-sheet space-y-4 rounded-md px-5 pt-6 pb-5">
            <PendingLine className="h-5 w-3/5" />
            {(isSignUp ? ["name", "email", "password"] : ["email", "password"]).map((field) => (
              <div key={field} className="space-y-1.5">
                <PendingLine className="h-4.5 w-1/5" />
                <div className="h-11 rounded-md bg-muted md:h-9" />
              </div>
            ))}
            <div className="h-11 rounded-md bg-muted md:h-9" />
            <PendingLine className="mx-auto h-5 w-3/5" />
          </div>
        </Folder>
      </div>
    </AuthLayout>
  );
}

/** Takes the height of the text it stands for, so that the page does not move when it is ready. */
function PendingLine({ className }: Readonly<{ className: string }>) {
  return (
    <div className={cn("flex items-center", className)}>
      <div className="h-3 w-full rounded-full bg-muted" />
    </div>
  );
}
