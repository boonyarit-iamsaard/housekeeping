import type { QueryClient } from "@tanstack/react-query";
import type { ErrorComponentProps } from "@tanstack/react-router";
import { createRootRouteWithContext, Link, Outlet } from "@tanstack/react-router";

export interface RouterContext {
  readonly queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  notFoundComponent: NotFoundView,
  errorComponent: RootErrorView,
});

function RootLayout() {
  return <Outlet />;
}

function NotFoundView() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 pb-safe-6 pt-safe-6">
      <div className="space-y-3 text-center">
        <h1 className="text-2xl font-extrabold">Page not found</h1>
        <p className="text-sm text-muted-foreground">The page you requested does not exist.</p>
        <Link to="/" className="text-sm font-medium underline underline-offset-4">
          Go home
        </Link>
      </div>
    </main>
  );
}

function RootErrorView({ error }: Readonly<ErrorComponentProps>) {
  const message = error instanceof Error ? error.message : "An unexpected error occurred.";
  return (
    <main className="flex min-h-screen items-center justify-center px-6 pb-safe-6 pt-safe-6">
      <div className="space-y-3 text-center">
        <h1 className="text-2xl font-extrabold">Something went wrong</h1>
        <p className="text-sm text-muted-foreground">{message}</p>
        <Link to="/" className="text-sm font-medium underline underline-offset-4">
          Try again
        </Link>
      </div>
    </main>
  );
}
