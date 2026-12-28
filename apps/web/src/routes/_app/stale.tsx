import { createFileRoute } from "@tanstack/react-router";
import { getLocalToday } from "@/features/entries/dates";
import { EntryListView } from "@/features/entries/entry-list-view";
import { validateEntryListSearch } from "@/features/entries/view-search";

export const Route = createFileRoute("/_app/stale")({
  validateSearch: validateEntryListSearch,
  component: StalePage,
});

function StalePage() {
  const today = getLocalToday();
  return (
    <EntryListView
      view="stale"
      search={Route.useSearch()}
      today={today}
      subtitle="Open tasks and events more than 7 days overdue. Re-date or drop them."
      errorFallback="Could not load Stale entries."
      emptyMessage="No stale entries."
      emptyHint="Everything overdue is within 7 days."
      listAriaLabel="Stale entries"
    />
  );
}
