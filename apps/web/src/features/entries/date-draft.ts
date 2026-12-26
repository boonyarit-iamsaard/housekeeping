import { isValidIsoDate, isValidIsoMonth } from "@housekeeping/domain/entry";

export type DateDraftPrecision = "none" | "day" | "month";

export interface EntryDateDraft {
  precision: DateDraftPrecision;
  date: string;
  time: string;
}

export interface EntryDatePatch {
  date: string | null;
  time: string | null;
}

export interface CreateEntryDateDraftInput {
  date: string | null;
  time: string | null;
}

export interface SetEntryDatePrecisionInput {
  draft: Readonly<EntryDateDraft>;
  precision: DateDraftPrecision;
  today: string;
}

export function createEntryDateDraft({
  date,
  time,
}: Readonly<CreateEntryDateDraftInput>): EntryDateDraft {
  if (date === null) {
    return { precision: "none", date: "", time: "" };
  }
  if (isValidIsoMonth(date)) {
    return { precision: "month", date, time: "" };
  }
  return { precision: "day", date, time: time ?? "" };
}

export function setEntryDatePrecision({
  draft,
  precision,
  today,
}: Readonly<SetEntryDatePrecisionInput>): EntryDateDraft {
  if (precision === draft.precision) {
    return { ...draft };
  }
  if (precision === "none") {
    return { precision: "none", date: "", time: "" };
  }
  if (precision === "month") {
    const candidateMonth = draft.date.slice(0, 7);
    const nextMonth = isValidIsoMonth(candidateMonth) ? candidateMonth : today.slice(0, 7);
    return { precision: "month", date: nextMonth, time: "" };
  }
  if (isValidIsoDate(draft.date)) {
    return { precision: "day", date: draft.date, time: draft.time };
  }
  const candidateMonth = draft.date.slice(0, 7);
  if (
    draft.date.length === 0 ||
    !isValidIsoMonth(candidateMonth) ||
    candidateMonth === today.slice(0, 7)
  ) {
    return { precision: "day", date: today, time: "" };
  }
  return { precision: "day", date: `${candidateMonth}-01`, time: "" };
}

export function setEntryDateValue(draft: Readonly<EntryDateDraft>, value: string): EntryDateDraft {
  if (draft.precision === "none") {
    return { ...draft };
  }
  if (draft.precision === "month") {
    return { precision: "month", date: value.slice(0, 7), time: "" };
  }
  return { precision: "day", date: value, time: value.length === 0 ? "" : draft.time };
}

export function setEntryTimeValue(draft: Readonly<EntryDateDraft>, value: string): EntryDateDraft {
  if (draft.precision !== "day") {
    return { ...draft, time: "" };
  }
  return { ...draft, time: value };
}

export function toEntryDatePatch(draft: Readonly<EntryDateDraft>): EntryDatePatch {
  if (draft.precision === "none" || draft.date.length === 0) {
    return { date: null, time: null };
  }
  if (draft.precision === "month") {
    return { date: draft.date.slice(0, 7), time: null };
  }
  return { date: draft.date, time: draft.time.length > 0 ? draft.time : null };
}
