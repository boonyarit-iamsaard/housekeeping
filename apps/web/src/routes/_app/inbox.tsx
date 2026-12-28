import { createFileRoute } from "@tanstack/react-router";
import { EntryListView } from "@/features/entries/entry-list-view";
import { validateEntryListSearch } from "@/features/entries/view-search";

export const Route = createFileRoute("/_app/inbox")({
  validateSearch: validateEntryListSearch,
  component: InboxPage,
});

function InboxPage() {
  return (
    <EntryListView
      view="inbox"
      search={Route.useSearch()}
      subtitle="Undated open entries awaiting triage."
      quickCapture={{ defaultDate: null, placeholder: "Capture a fleeting thought..." }}
      errorFallback="Could not load Inbox."
      emptyMessage="Inbox is empty."
      emptyHint="Capture a thought above whenever something comes to mind."
      listAriaLabel="Inbox entries"
    />
  );
}
