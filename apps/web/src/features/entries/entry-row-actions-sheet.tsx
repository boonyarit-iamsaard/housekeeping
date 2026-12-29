import type { DatePrecision } from "@housekeeping/domain/entry";
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  Calendar as CalendarIcon,
  Cloud,
  Hourglass,
  Inbox,
  MoreHorizontal,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { MonthGrid } from "@/components/ui/month-grid";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { Entry } from "@/core/api/generated/types.gen";
import { getApiErrorMessage } from "@/core/api/http";
import { cn } from "@/core/ui/cn";
import { ModalOverlay } from "@/core/ui/modal-overlay";
import type { EntryDateDraft } from "./date-draft";
import {
  createEntryDateDraft,
  setEntryDatePrecision,
  setEntryDateValue,
  setEntryTimeValue,
  toEntryDatePatch,
} from "./date-draft";
import { getLocalNextMonth, getLocalNextWeek, getLocalToday, getLocalTomorrow } from "./dates";
import type { RowActionStatus } from "./entry-row-actions-model";
import { getRowStatusActions, pickAdjacentEntryId } from "./entry-row-actions-model";
import type { EntryRowPatch } from "./use-entry-row-patch";

const ACTION_ICONS: Record<RowActionStatus, typeof Hourglass> = {
  waiting: Hourglass,
  someday: Cloud,
  dropped: Ban,
};

const PRECISION_OPTIONS = [
  { value: "day", label: "Day" },
  { value: "month", label: "Month" },
] as const satisfies readonly { value: DatePrecision; label: string }[];

const SHEET_ROW_CLASS =
  "flex min-h-12 w-full items-center gap-3 rounded-md border px-3 text-left text-base font-semibold transition-colors disabled:opacity-50";

function createInitialDateDraft(entry: Readonly<Pick<Entry, "date" | "time">>, today: string) {
  const draft = createEntryDateDraft({ date: entry.date, time: entry.time });
  if (draft.precision === "none") {
    return setEntryDatePrecision({ draft, precision: "day", today });
  }
  return draft;
}

function getFallbackFocusTarget(entryId: string): HTMLElement | null {
  const triggers = Array.from(document.querySelectorAll<HTMLElement>("[data-entry-trigger]"));
  const visibleIds = triggers
    .map((el) => el.dataset.entryTrigger)
    .filter((id): id is string => id !== undefined);
  const adjacentId = pickAdjacentEntryId(visibleIds, entryId);
  if (adjacentId !== null) {
    return triggers.find((el) => el.dataset.entryTrigger === adjacentId) ?? null;
  }
  return document.querySelector<HTMLElement>("h1");
}

function focusFallback(target: HTMLElement | null) {
  if (!target?.isConnected) {
    return;
  }
  if (target.tagName === "H1" && !target.hasAttribute("tabindex")) {
    target.tabIndex = -1;
  }
  target.focus();
}

export interface EntryRowActionsSheetProps {
  entry: Entry;
  isPending: boolean;
  onPatch: (patch: Readonly<EntryRowPatch>) => Promise<void>;
}

export function EntryRowActionsSheet({
  entry,
  isPending,
  onPatch,
}: Readonly<EntryRowActionsSheetProps>) {
  const [open, setOpen] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const today = getLocalToday();
  const [draft, setDraft] = useState<EntryDateDraft>(() => createInitialDateDraft(entry, today));

  const triggerRef = useRef<HTMLButtonElement>(null);
  const pendingFallbackRef = useRef<HTMLElement | null>(null);
  const actedAtRef = useRef<number | null>(null);
  const busy = isPending || isSaving;
  const actions = getRowStatusActions(entry);

  // If the row is removed from the list shortly after an action closes the sheet,
  // move focus to a neighboring row (or the page heading) instead of leaving it on body.
  useEffect(() => {
    const trigger = triggerRef.current;
    return () => {
      const actedAt = actedAtRef.current;
      if (actedAt === null || Date.now() - actedAt > 5000) {
        return;
      }
      const active = document.activeElement;
      if (active === null || active === document.body || active === trigger) {
        const fallback = pendingFallbackRef.current;
        queueMicrotask(() => focusFallback(fallback));
      }
    };
  }, []);

  function openSheet() {
    setErrorMessage(null);
    setShowDatePicker(false);
    setDraft(createInitialDateDraft(entry, getLocalToday()));
    setOpen(true);
  }

  function closeSheet() {
    setOpen(false);
    setShowDatePicker(false);
    setErrorMessage(null);
  }

  async function applyAction(patch: Readonly<EntryRowPatch>) {
    setErrorMessage(null);
    setIsSaving(true);
    try {
      pendingFallbackRef.current = getFallbackFocusTarget(entry.id);
      await onPatch(patch);
      actedAtRef.current = Date.now();
      closeSheet();
    } catch (error: unknown) {
      pendingFallbackRef.current = null;
      setErrorMessage(getApiErrorMessage(error, "Could not update entry. Please try again."));
    } finally {
      setIsSaving(false);
    }
  }

  function handlePrecisionChange(nextPrecision: DatePrecision) {
    setDraft((prev) => setEntryDatePrecision({ draft: prev, precision: nextPrecision, today }));
  }

  async function handleApplyCustomDate() {
    if (draft.precision === "none" || draft.date.length === 0) {
      return;
    }
    await applyAction(toEntryDatePatch(draft));
  }

  const presets = [
    { label: "Today", date: today },
    { label: "Tomorrow", date: getLocalTomorrow(today) },
    { label: "Next week", date: getLocalNextWeek(today) },
    { label: "Next month", date: getLocalNextMonth(today) },
  ];

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`More actions for ${entry.title}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        disabled={isPending}
        onClick={openSheet}
        className="flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
      >
        <MoreHorizontal className="size-5" aria-hidden="true" />
      </button>

      <ModalOverlay
        open={open}
        onClose={closeSheet}
        ariaLabel={`Actions for ${entry.title}`}
        backdropClassName="items-end justify-center"
        panelClassName="max-h-[88dvh] w-full overflow-y-auto rounded-t-2xl surface-sheet px-4 pb-safe-8 pt-3 shadow-xl"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" aria-hidden="true" />

        <div className="flex items-start justify-between gap-2 pb-2">
          <div className="flex min-w-0 items-center gap-1">
            {showDatePicker ? (
              <button
                type="button"
                aria-label="Back to actions"
                disabled={busy}
                onClick={() => {
                  setErrorMessage(null);
                  setShowDatePicker(false);
                }}
                className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
              >
                <ArrowLeft className="size-5" aria-hidden="true" />
              </button>
            ) : null}
            <h2 className="line-clamp-2 pt-2 text-base/6 font-extrabold">
              {showDatePicker ? `Re-date ${entry.title}` : entry.title}
            </h2>
          </div>

          <button
            type="button"
            aria-label={`Close actions for ${entry.title}`}
            disabled={busy}
            onClick={closeSheet}
            className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        {errorMessage ? (
          <Alert className="mb-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{errorMessage}</span>
          </Alert>
        ) : null}

        {showDatePicker ? (
          <div className="space-y-3 pt-1">
            <div className="grid grid-cols-2 gap-1.5">
              {presets.map(({ label, date }) => (
                <button
                  key={label}
                  type="button"
                  disabled={busy}
                  onClick={() => applyAction({ date })}
                  className={cn(
                    SHEET_ROW_CLASS,
                    "justify-center border-input surface-sheet text-sm font-bold hover:bg-muted",
                  )}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                disabled={busy}
                onClick={() => applyAction({ date: null })}
                className={cn(
                  SHEET_ROW_CLASS,
                  "col-span-2 justify-center border-transparent text-sm text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Inbox className="size-4" aria-hidden="true" />
                Clear (Inbox)
              </button>
            </div>

            <div className="border-t pt-3">
              <div className="space-y-3">
                <SegmentedControl
                  label="Date precision"
                  options={PRECISION_OPTIONS}
                  value={draft.precision === "month" ? "month" : "day"}
                  onChange={handlePrecisionChange}
                  disabled={busy}
                  fullWidth
                />

                {draft.precision === "day" ? (
                  <div className="space-y-2">
                    <Calendar
                      label="Custom date"
                      value={draft.date}
                      today={today}
                      onSelect={(nextDate) => setDraft((prev) => setEntryDateValue(prev, nextDate))}
                    />
                    <Input
                      aria-label="Custom time"
                      type="time"
                      value={draft.time}
                      disabled={busy}
                      onChange={(event) =>
                        setDraft((prev) => setEntryTimeValue(prev, event.target.value))
                      }
                      className="h-11"
                    />
                  </div>
                ) : null}

                {draft.precision === "month" ? (
                  <MonthGrid
                    label="Custom month"
                    value={draft.date}
                    today={today}
                    onSelect={(month) => setDraft((prev) => setEntryDateValue(prev, month))}
                    className="w-full"
                  />
                ) : null}

                <Button
                  type="button"
                  className="h-11 w-full"
                  disabled={draft.precision === "none" || draft.date.length === 0 || busy}
                  onClick={handleApplyCustomDate}
                >
                  Apply
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-1 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setErrorMessage(null);
                setDraft(createInitialDateDraft(entry, getLocalToday()));
                setShowDatePicker(true);
              }}
              className={cn(SHEET_ROW_CLASS, "border-transparent hover:bg-muted")}
            >
              <CalendarIcon className="size-5 text-muted-foreground" aria-hidden="true" />
              <span>Re-date</span>
            </button>

            {actions.map((action) => {
              const Icon = ACTION_ICONS[action.status];
              const isDestructive = action.status === "dropped";
              return (
                <button
                  key={action.status}
                  type="button"
                  aria-pressed={action.active}
                  disabled={busy}
                  onClick={() => applyAction({ status: action.nextStatus })}
                  className={cn(
                    SHEET_ROW_CLASS,
                    action.active
                      ? "border-primary/45 tint"
                      : cn(
                          "border-transparent hover:bg-muted",
                          isDestructive && "hover:text-destructive",
                        ),
                  )}
                >
                  <Icon
                    className={cn("size-5", !action.active && "text-muted-foreground")}
                    aria-hidden="true"
                  />
                  <span>{action.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </ModalOverlay>
    </>
  );
}
