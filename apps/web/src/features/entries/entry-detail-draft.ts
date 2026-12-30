import type {
  Entry,
  EntryStatus,
  EntryType,
  UpdateEntryRequest,
} from "@/core/api/generated/types.gen";
import type { EntryDateDraft } from "./date-draft";
import { createEntryDateDraft, toEntryDatePatch } from "./date-draft";

export interface EntryDetailDraft {
  title: string;
  body: string;
  type: EntryType;
  status: EntryStatus;
  areaId: string;
  tags: readonly string[];
  dateDraft: EntryDateDraft;
  deadline: string;
}

export function createEntryDetailDraft(entry: Readonly<Entry>): EntryDetailDraft {
  return {
    title: entry.title,
    body: entry.body,
    type: entry.type,
    status: entry.status,
    areaId: entry.area.id,
    tags: entry.tags.map((tag) => tag.name),
    dateDraft: createEntryDateDraft({ date: entry.date, time: entry.time }),
    deadline: entry.deadline ?? "",
  };
}

function areStringArraysEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] !== b[index]) {
      return false;
    }
  }
  return true;
}

function areDateDraftsEqual(a: Readonly<EntryDateDraft>, b: Readonly<EntryDateDraft>): boolean {
  if (a.precision !== b.precision) {
    return false;
  }
  if (a.precision === "none") {
    return true;
  }
  if (a.precision === "month" && b.precision === "month") {
    return a.date === b.date;
  }
  if (a.precision === "day" && b.precision === "day") {
    return a.date === b.date && a.time === b.time;
  }
  return false;
}

export function isEntryDetailDraftDirty(
  entry: Readonly<Entry>,
  draft: Readonly<EntryDetailDraft>,
): boolean {
  const initial = createEntryDetailDraft(entry);
  if (
    draft.title !== initial.title ||
    draft.body !== initial.body ||
    draft.type !== initial.type ||
    draft.status !== initial.status ||
    draft.areaId !== initial.areaId ||
    draft.deadline !== initial.deadline
  ) {
    return true;
  }
  if (!areStringArraysEqual(draft.tags, initial.tags)) {
    return true;
  }
  return !areDateDraftsEqual(draft.dateDraft, initial.dateDraft);
}

/** Takes the entry's newer status, Date and Time, except those the owner has edited in the draft. */
export function rebaseEntryDetailDraft({
  draft,
  baseline,
  next,
}: Readonly<{
  draft: Readonly<EntryDetailDraft>;
  baseline: Readonly<Entry>;
  next: Readonly<Entry>;
}>): EntryDetailDraft {
  return {
    ...draft,
    status: draft.status === baseline.status ? next.status : draft.status,
    dateDraft: areDateDraftsEqual(draft.dateDraft, createEntryDateDraft(baseline))
      ? createEntryDateDraft(next)
      : draft.dateDraft,
  };
}

export function applyEntryQuickStatus(
  draft: Readonly<EntryDetailDraft>,
  targetStatus: Exclude<EntryStatus, "open">,
): EntryDetailDraft {
  return {
    ...draft,
    status: draft.status === targetStatus ? "open" : targetStatus,
  };
}

export function applyEntryQuickDate(
  draft: Readonly<EntryDetailDraft>,
  patch: Readonly<{ date: string | null; time?: string | null }>,
): EntryDetailDraft {
  return {
    ...draft,
    dateDraft: createEntryDateDraft({
      date: patch.date,
      time: patch.time === undefined ? toEntryDatePatch(draft.dateDraft).time : patch.time,
    }),
  };
}

export type UpdateEntryRequestResult =
  | { ok: true; value: UpdateEntryRequest }
  | { ok: false; error: string };

export function toUpdateEntryRequest(draft: Readonly<EntryDetailDraft>): UpdateEntryRequestResult {
  const trimmedTitle = draft.title.trim();
  if (trimmedTitle.length === 0) {
    return { ok: false, error: "Title is required." };
  }
  const { date, time } = toEntryDatePatch(draft.dateDraft);
  return {
    ok: true,
    value: {
      title: trimmedTitle,
      body: draft.body,
      type: draft.type,
      status: draft.status,
      areaId: draft.areaId,
      tags: [...draft.tags],
      date,
      time,
      deadline: draft.deadline.length > 0 ? draft.deadline : null,
    },
  };
}
