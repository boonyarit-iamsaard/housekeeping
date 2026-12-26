import { createFileRoute } from "@tanstack/react-router";
import { formatDisplayDate, getLocalToday } from "@/features/entries/dates";
import { EntryListView } from "@/features/entries/entry-list-view";

export const Route = createFileRoute("/_app/today")({
  component: TodayPage,
});

function TodayPage() {
  const today = getLocalToday();
  return (
    <EntryListView
      view="today"
      today={today}
      title="Today"
      subtitle={formatDisplayDate(today)}
      quickCapture={{ defaultDate: today, placeholder: "Add a task for today..." }}
      errorFallback="Could not load today's entries."
      emptyMessage="Nothing planned for today. Add an entry above to get started."
      listAriaLabel="Today entries"
    />
  );
}
