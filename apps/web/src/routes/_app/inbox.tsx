import { createFileRoute } from "@tanstack/react-router";
import { EntryListView } from "@/features/entries/entry-list-view";

export const Route = createFileRoute("/_app/inbox")({
  component: InboxPage,
});

function InboxPage() {
  return (
    <EntryListView
      view="inbox"
      title="Inbox"
      subtitle="Undated open entries awaiting triage."
      quickCapture={{ defaultDate: null, placeholder: "Capture a fleeting thought..." }}
      errorFallback="Could not load Inbox."
      emptyMessage="Inbox is empty."
      listAriaLabel="Inbox entries"
    />
  );
}
