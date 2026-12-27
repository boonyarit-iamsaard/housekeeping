import type { Entry, EntryStatus } from "@/core/api/generated/types.gen";

export interface UndoEntryRestore {
  id: string;
  status: EntryStatus;
  date: string | null;
  time: string | null;
}

export interface UndoAction {
  id: string;
  message: string;
  items: readonly UndoEntryRestore[];
}

export type UndoableEntrySnapshot = Pick<Entry, "status" | "date" | "time">;

export function hasUndoableEntryChange(
  before: Readonly<UndoableEntrySnapshot>,
  after: Readonly<UndoableEntrySnapshot>,
): boolean {
  return before.status !== after.status || before.date !== after.date || before.time !== after.time;
}

function buildStatusMessage(title: string, nextStatus: EntryStatus): string {
  switch (nextStatus) {
    case "done":
      return `Marked "${title}" done`;
    case "waiting":
      return `Moved "${title}" to Waiting`;
    case "someday":
      return `Moved "${title}" to Someday`;
    case "dropped":
      return `Dropped "${title}"`;
    case "open":
      return `Reopened "${title}"`;
  }
}

function buildEntryUndoMessage(entry: Readonly<Entry>, next: Readonly<Entry>): string {
  const statusChanged = entry.status !== next.status;
  const dateChanged = entry.date !== next.date || entry.time !== next.time;

  if (statusChanged && !dateChanged) {
    return buildStatusMessage(next.title, next.status);
  }
  if (!statusChanged && dateChanged) {
    return next.date === null
      ? `Cleared date for "${next.title}"`
      : `Updated date for "${next.title}"`;
  }
  return `Updated "${next.title}"`;
}

export function createEntryUndoAction({
  entry,
  next,
}: Readonly<{ entry: Readonly<Entry>; next: Readonly<Entry> }>): UndoAction | null {
  if (!hasUndoableEntryChange(entry, next)) {
    return null;
  }

  return {
    id: `${entry.id}:${Date.now()}`,
    message: buildEntryUndoMessage(entry, next),
    items: [
      {
        id: entry.id,
        status: entry.status,
        date: entry.date,
        time: entry.time,
      },
    ],
  };
}
