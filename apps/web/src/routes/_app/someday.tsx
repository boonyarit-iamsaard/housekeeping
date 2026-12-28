import { createFileRoute } from "@tanstack/react-router";
import { EntryListView } from "@/features/entries/entry-list-view";
import { validateEntryListSearch } from "@/features/entries/view-search";

export const Route = createFileRoute("/_app/someday")({
  validateSearch: validateEntryListSearch,
  component: SomedayPage,
});

function SomedayPage() {
  return (
    <EntryListView
      view="someday"
      search={Route.useSearch()}
      subtitle="Ideas parked for later review."
      quickCapture={{
        defaultDate: null,
        defaultStatus: "someday",
        placeholder: "Add a someday idea...",
      }}
      errorFallback="Could not load Someday entries."
      emptyMessage="No someday ideas parked yet."
      emptyHint="Park ideas here so Today stays focused without losing them."
      listAriaLabel="Someday entries"
    />
  );
}
