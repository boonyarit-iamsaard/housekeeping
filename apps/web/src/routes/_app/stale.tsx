import { createFileRoute } from "@tanstack/react-router";
import { getLocalToday } from "@/features/entries/dates";
import { EntryListView } from "@/features/entries/entry-list-view";

export const Route = createFileRoute("/_app/stale")({
  component: StalePage,
});

function StalePage() {
  const today = getLocalToday();
  return (
    <EntryListView
      view="stale"
      today={today}
      title="Stale"
      subtitle="Open tasks and events more than 7 days overdue. Re-date or drop them."
      errorFallback="Could not load Stale entries."
      emptyMessage="No stale entries. Everything overdue is within 7 days."
      listAriaLabel="Stale entries"
    />
  );
}
