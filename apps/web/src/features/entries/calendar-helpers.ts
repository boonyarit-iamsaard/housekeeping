export const CALENDAR_ANY_DAY_HEADING_CLASS = "text-sm/5 font-extrabold";

/** Builds the accessible label for a month-grid day, counting entries and active Deadlines. */
export function formatCalendarDayLabel({
  dateHeading,
  entryCount,
  activeDeadlineCount,
}: Readonly<{
  dateHeading: string;
  entryCount: number;
  activeDeadlineCount: number;
}>): string {
  const parts = [dateHeading, `${entryCount} ${entryCount === 1 ? "entry" : "entries"}`];
  if (activeDeadlineCount > 0) {
    parts.push(`${activeDeadlineCount} ${activeDeadlineCount === 1 ? "deadline" : "deadlines"}`);
  }
  return parts.join(", ");
}

/** Reports whether a horizontally scrollable container has hidden content on either side. */
export function getHorizontalScrollEdges({
  scrollLeft,
  scrollWidth,
  clientWidth,
}: Readonly<{
  scrollLeft: number;
  scrollWidth: number;
  clientWidth: number;
}>): { left: boolean; right: boolean } {
  return {
    left: scrollLeft > 1,
    right: scrollLeft + clientWidth < scrollWidth - 1,
  };
}
