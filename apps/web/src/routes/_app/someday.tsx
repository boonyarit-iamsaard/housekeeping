import { createFileRoute } from "@tanstack/react-router";
import { EntryListView } from "@/features/entries/entry-list-view";

export const Route = createFileRoute("/_app/someday")({
  component: SomedayPage,
});

function SomedayPage() {
  return (
    <EntryListView
      view="someday"
      title="Someday"
      subtitle="Ideas parked for later review."
      quickCapture={{
        defaultDate: null,
        defaultStatus: "someday",
        placeholder: "Add a someday idea...",
      }}
      errorFallback="Could not load Someday entries."
      emptyMessage="No someday ideas parked yet."
      listAriaLabel="Someday entries"
    />
  );
}
