import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/_app/app")({
  component: AppHomePage,
});

function AppHomePage() {
  const { session } = Route.useRouteContext();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Welcome, {session.user.name}</CardTitle>
        <CardDescription>Signed in as {session.user.email}.</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">
          Your authenticated Housekeeping workspace is ready.
        </p>
      </CardContent>
    </Card>
  );
}
