import { createFileRoute } from "@tanstack/react-router";
import { EntryListView } from "@/features/entries/entry-list-view";

export const Route = createFileRoute("/_app/waiting")({
  component: WaitingPage,
});

function WaitingPage() {
  return (
    <EntryListView
      view="waiting"
      title="Waiting"
      subtitle="Entries blocked on someone or something."
      quickCapture={{
        defaultDate: null,
        defaultStatus: "waiting",
        placeholder: "Add a waiting entry...",
      }}
      errorFallback="Could not load Waiting entries."
      emptyMessage="Nothing waiting right now."
      listAriaLabel="Waiting entries"
    />
  );
}
