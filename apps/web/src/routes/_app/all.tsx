import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/all")({
  component: AllPage,
});

function AllPage() {
  return (
    <div className="space-y-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">All</h1>
        <p className="text-sm text-muted-foreground">Search and browse every entry.</p>
      </header>
      <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        Full search and filtering arrive in a later slice.
      </p>
    </div>
  );
}
