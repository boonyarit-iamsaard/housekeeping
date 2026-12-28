import { createFileRoute } from "@tanstack/react-router";
import { EntryListView } from "@/features/entries/entry-list-view";
import { validateEntryListSearch } from "@/features/entries/view-search";

export const Route = createFileRoute("/_app/waiting")({
  validateSearch: validateEntryListSearch,
  component: WaitingPage,
});

function WaitingPage() {
  return (
    <EntryListView
      view="waiting"
      search={Route.useSearch()}
      subtitle="Entries blocked on someone or something."
      quickCapture={{
        defaultDate: null,
        defaultStatus: "waiting",
        placeholder: "Add a waiting entry...",
      }}
      errorFallback="Could not load Waiting entries."
      emptyMessage="Nothing waiting right now."
      emptyHint="Move an entry to Waiting when you are blocked on someone else."
      listAriaLabel="Waiting entries"
    />
  );
}
