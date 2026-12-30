import type { Entry, EntryStatus } from "@/core/api/generated/types.gen";

export interface UndoEntryRestore {
  id: string;
  status: EntryStatus;
  date: string | null;
  time: string | null;
}

export interface UndoAction {
  id: string;
  /** What changed, ending in the title, which is cut short when there is no room. */
  message: string;
  /** Follows the message and is never cut, such as `to Someday`. */
  outcome?: string;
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

type UndoText = Pick<UndoAction, "message" | "outcome">;

function buildStatusMessage(subject: string, nextStatus: EntryStatus): UndoText {
  switch (nextStatus) {
    case "done":
      return { message: `Marked ${subject}`, outcome: "done" };
    case "waiting":
      return { message: `Moved ${subject}`, outcome: "to Waiting" };
    case "someday":
      return { message: `Moved ${subject}`, outcome: "to Someday" };
    case "dropped":
      return { message: `Dropped ${subject}` };
    case "open":
      return { message: `Reopened ${subject}` };
  }
}

function buildEntryUndoMessage(
  { entry, next }: Readonly<EntryUndoPair>,
  subject: string,
): UndoText {
  const statusChanged = entry.status !== next.status;
  const dateChanged = entry.date !== next.date || entry.time !== next.time;

  if (statusChanged && !dateChanged) {
    return buildStatusMessage(subject, next.status);
  }
  if (!statusChanged && dateChanged) {
    return {
      message: next.date === null ? `Cleared date for ${subject}` : `Updated date for ${subject}`,
    };
  }
  return { message: `Updated ${subject}` };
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
    ...buildEntryUndoMessage(first, subject),
    items: changed.map(({ entry }) => ({
      id: entry.id,
      status: entry.status,
      date: entry.date,
      time: entry.time,
    })),
  };
}
