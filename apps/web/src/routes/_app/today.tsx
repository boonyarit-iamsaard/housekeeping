import { createFileRoute } from "@tanstack/react-router";
import { TodayView } from "@/features/entries/today-view";
import { validateViewFilterSearch } from "@/features/entries/view-search";

export const Route = createFileRoute("/_app/today")({
  validateSearch: validateViewFilterSearch,
  component: TodayPage,
});

function TodayPage() {
  return <TodayView search={Route.useSearch()} />;
}
