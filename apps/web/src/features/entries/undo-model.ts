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

export interface EntryUndoPair {
  entry: Readonly<Entry>;
  next: Readonly<Entry>;
}

export type UndoableEntrySnapshot = Pick<Entry, "status" | "date" | "time">;

export function hasUndoableEntryChange(
  before: Readonly<UndoableEntrySnapshot>,
  after: Readonly<UndoableEntrySnapshot>,
): boolean {
  return before.status !== after.status || before.date !== after.date || before.time !== after.time;
}

function buildStatusMessage(subject: string, nextStatus: EntryStatus): string {
  switch (nextStatus) {
    case "done":
      return `Marked ${subject} done`;
    case "waiting":
      return `Moved ${subject} to Waiting`;
    case "someday":
      return `Moved ${subject} to Someday`;
    case "dropped":
      return `Dropped ${subject}`;
    case "open":
      return `Reopened ${subject}`;
  }
}

function buildEntryUndoMessage({ entry, next }: Readonly<EntryUndoPair>, subject: string): string {
  const statusChanged = entry.status !== next.status;
  const dateChanged = entry.date !== next.date || entry.time !== next.time;

  if (statusChanged && !dateChanged) {
    return buildStatusMessage(subject, next.status);
  }
  if (!statusChanged && dateChanged) {
    return next.date === null ? `Cleared date for ${subject}` : `Updated date for ${subject}`;
  }
  return `Updated ${subject}`;
}

/** One Undo for every Entry of a change; the Entries it left as they were are not restored. */
export function createEntryUndoAction(
  ...pairs: readonly Readonly<EntryUndoPair>[]
): UndoAction | null {
  const changed = pairs.filter(({ entry, next }) => hasUndoableEntryChange(entry, next));
  const [first] = changed;
  if (first === undefined) {
    return null;
  }

  const subject = changed.length === 1 ? `"${first.next.title}"` : `${changed.length} entries`;
  return {
    id: `${first.entry.id}:${Date.now()}`,
    message: buildEntryUndoMessage(first, subject),
    items: changed.map(({ entry }) => ({
      id: entry.id,
      status: entry.status,
      date: entry.date,
      time: entry.time,
    })),
  };
}
