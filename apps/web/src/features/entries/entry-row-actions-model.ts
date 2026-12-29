import type { Entry, EntryStatus } from "@/core/api/generated/types.gen";

export type RowActionStatus = "waiting" | "someday" | "dropped";

export interface RowStatusAction {
  status: RowActionStatus;
  active: boolean;
  nextStatus: EntryStatus;
  label: string;
  ariaLabel: string;
}

export function getRowStatusActions(
  entry: Readonly<Pick<Entry, "title" | "status">>,
): readonly RowStatusAction[] {
  const isWaiting = entry.status === "waiting";
  const isSomeday = entry.status === "someday";
  const isDropped = entry.status === "dropped";

  return [
    {
      status: "waiting",
      active: isWaiting,
      nextStatus: isWaiting ? "open" : "waiting",
      label: isWaiting ? "Reopen from Waiting" : "Waiting",
      ariaLabel: isWaiting
        ? `Reopen ${entry.title} from Waiting`
        : `Move ${entry.title} to Waiting`,
    },
    {
      status: "someday",
      active: isSomeday,
      nextStatus: isSomeday ? "open" : "someday",
      label: isSomeday ? "Reopen from Someday" : "Someday",
      ariaLabel: isSomeday
        ? `Reopen ${entry.title} from Someday`
        : `Move ${entry.title} to Someday`,
    },
    {
      status: "dropped",
      active: isDropped,
      nextStatus: isDropped ? "open" : "dropped",
      label: isDropped ? "Reopen" : "Drop",
      ariaLabel: isDropped ? `Reopen ${entry.title}` : `Drop ${entry.title}`,
    },
  ];
}

export function pickAdjacentEntryId(
  visibleIds: readonly string[],
  currentId: string,
): string | null {
  const index = visibleIds.indexOf(currentId);
  if (index === -1) {
    return null;
  }
  return visibleIds[index + 1] ?? visibleIds[index - 1] ?? null;
}
