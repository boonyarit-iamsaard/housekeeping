import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Link, Outlet } from "@tanstack/react-router";
import { useDocumentTitle } from "@/core/ui/document-title";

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
  useDocumentTitle("Page not found");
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

function RootErrorView() {
  useDocumentTitle("Something went wrong");
  return (
    <main className="flex min-h-screen items-center justify-center px-6 pb-safe-6 pt-safe-6">
      <div className="space-y-3 text-center">
        <h1 className="text-2xl font-extrabold">Something went wrong</h1>
        <p className="text-sm text-muted-foreground">
          Housekeeping could not load. If trying again does not help, check your connection.
        </p>
        <Link to="/" className="text-sm font-medium underline underline-offset-4">
          Try again
        </Link>
      </div>
    </main>
  );
}
