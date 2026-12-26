import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/areas")({
  component: AreasPage,
});

function AreasPage() {
  return (
    <div className="space-y-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Areas</h1>
        <p className="text-sm text-muted-foreground">Manage your life domains.</p>
      </header>
      <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        Area management arrives in a later slice.
      </p>
    </div>
  );
}
