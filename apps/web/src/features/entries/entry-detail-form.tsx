import { AlertCircle, Check, ChevronDown, RotateCcw, Trash2, X } from "lucide-react";
import type { SubmitEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import type { Entry, EntryStatus, EntryType } from "@/core/api/generated/types.gen";
import { getApiErrorMessage } from "@/core/api/http";
import { cn } from "@/core/ui/cn";
import type { DateDraftPrecision } from "./date-draft";
import {
  createEntryDateDraft,
  setEntryDatePrecision,
  setEntryDateValue,
  setEntryTimeValue,
  toEntryDatePatch,
} from "./date-draft";
import { getLocalToday } from "./dates";
import { EntryBulletIcon } from "./entry-bullet";
import type { EntryDetailDraft } from "./entry-detail-draft";
import { toUpdateEntryRequest } from "./entry-detail-draft";
import {
  useAreasQuery,
  useDeleteEntryMutation,
  useTagsQuery,
  useUpdateEntryMutation,
} from "./queries";
import { QuickDatePopover } from "./quick-date-popover";
import { TagInput } from "./tag-input";
import { useUndo } from "./use-undo";

export interface EntryDetailFormProps {
  entry: Entry;
  draft: EntryDetailDraft;
  isDirty: boolean;
  confirmingDelete: boolean;
  errorMessage: string | null;
  onChangeDraft: (updater: (prev: EntryDetailDraft) => EntryDetailDraft) => void;
  onChangeConfirmingDelete: (confirming: boolean) => void;
  onChangeErrorMessage: (message: string | null) => void;
  onSaved: () => void;
  onDeleted: () => void;
  onClose: () => void;
}

const DATE_PRECISION_OPTIONS = [
  { value: "none", label: "None (Inbox)" },
  { value: "day", label: "Day" },
  { value: "month", label: "Month" },
] as const satisfies readonly { value: DateDraftPrecision; label: string }[];

const SECONDARY_STATUS_ACTIONS = [
  { status: "waiting", label: "Waiting" },
  { status: "someday", label: "Someday" },
  { status: "dropped", label: "Drop" },
] as const;

function isEntryType(value: string): value is EntryType {
  return value === "task" || value === "event" || value === "note";
}

function isEntryStatus(value: string): value is EntryStatus {
  return (
    value === "open" ||
    value === "waiting" ||
    value === "someday" ||
    value === "done" ||
    value === "dropped"
  );
}

export function EntryDetailForm({
  entry,
  draft,
  isDirty,
  confirmingDelete,
  errorMessage,
  onChangeDraft,
  onChangeConfirmingDelete,
  onChangeErrorMessage,
  onSaved,
  onDeleted,
  onClose,
}: Readonly<EntryDetailFormProps>) {
  const { data: areas = [] } = useAreasQuery();
  const { data: availableTags = [] } = useTagsQuery();
  const updateMutation = useUpdateEntryMutation();
  const deleteMutation = useDeleteEntryMutation();
  const { showEntryUndo, clearUndoForEntry } = useUndo();

  const today = getLocalToday();
  const isBusy = updateMutation.isPending || deleteMutation.isPending;
  const isDone = draft.status === "done";
  const currentDatePatch = toEntryDatePatch(draft.dateDraft);
  const saveIsPrimary = isDirty || errorMessage !== null;

  function handleDateModeChange(mode: DateDraftPrecision) {
    onChangeDraft((prev) => ({
      ...prev,
      dateDraft: setEntryDatePrecision({ draft: prev.dateDraft, precision: mode, today }),
    }));
  }

  async function handleQuickStatus(targetStatus: Exclude<EntryStatus, "open">) {
    const nextStatus = draft.status === targetStatus ? "open" : targetStatus;
    if (isDirty) {
      onChangeDraft((prev) => ({ ...prev, status: nextStatus }));
      return;
    }
    onChangeErrorMessage(null);
    try {
      const updated = await updateMutation.mutateAsync({
        id: entry.id,
        body: { status: nextStatus },
      });
      showEntryUndo({ entry, next: updated });
      onSaved();
    } catch (error: unknown) {
      onChangeErrorMessage(
        getApiErrorMessage(error, "Could not save your changes. Please try again."),
      );
    }
  }

  async function handleQuickDate(patch: Readonly<{ date: string | null; time?: string | null }>) {
    if (isDirty) {
      onChangeDraft((prev) => ({
        ...prev,
        dateDraft: createEntryDateDraft({
          date: patch.date,
          time: patch.time === undefined ? toEntryDatePatch(prev.dateDraft).time : patch.time,
        }),
      }));
      return;
    }
    onChangeErrorMessage(null);
    try {
      const updated = await updateMutation.mutateAsync({
        id: entry.id,
        body: patch,
      });
      showEntryUndo({ entry, next: updated });
      onSaved();
    } catch (error: unknown) {
      onChangeErrorMessage(
        getApiErrorMessage(error, "Could not save your changes. Please try again."),
      );
    }
  }

  async function handleSave(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const requestResult = toUpdateEntryRequest(draft);
    if (!requestResult.ok) {
      onChangeErrorMessage(requestResult.error);
      return;
    }
    onChangeErrorMessage(null);

    try {
      const updated = await updateMutation.mutateAsync({
        id: entry.id,
        body: requestResult.value,
      });
      showEntryUndo({ entry, next: updated });
      onSaved();
    } catch (error: unknown) {
      onChangeErrorMessage(
        getApiErrorMessage(error, "Could not save your changes. Please try again."),
      );
    }
  }

  async function handleDelete() {
    onChangeErrorMessage(null);
    try {
      await deleteMutation.mutateAsync(entry.id);
      clearUndoForEntry(entry.id);
      onDeleted();
    } catch (error: unknown) {
      onChangeErrorMessage(
        getApiErrorMessage(error, "Could not delete this entry. Please try again."),
      );
    }
  }

  function renderDeleteControl(layout: "desktop" | "phone") {
    if (confirmingDelete) {
      return (
        <div
          className={cn(
            "flex items-center gap-2",
            layout === "phone" ? "justify-center" : undefined,
          )}
        >
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={handleDelete}
            disabled={isBusy}
            className={layout === "phone" ? "h-10 flex-1" : undefined}
          >
            {deleteMutation.isPending ? "Deleting…" : "Confirm delete"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isBusy}
            onClick={() => onChangeConfirmingDelete(false)}
            className={layout === "phone" ? "h-10 px-4" : undefined}
          >
            Cancel
          </Button>
        </div>
      );
    }

    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={isBusy}
        onClick={() => onChangeConfirmingDelete(true)}
        className={cn(
          "text-destructive hover:text-destructive",
          layout === "phone" ? "h-10 w-full justify-center" : "-ml-2 px-2",
        )}
      >
        <Trash2 className="size-4" />
        Delete
      </Button>
    );
  }

  return (
    <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
      {/* Sticky top header: Close stays first in DOM for dialog initial focus, rendered on right */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-3 md:px-5 md:pt-4">
        <button
          type="button"
          aria-label="Close entry details"
          onClick={onClose}
          className="order-last -mr-1.5 flex size-10 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:size-8"
        >
          <X className="size-4" />
        </button>

        <div className="flex min-w-0 items-center gap-0.5 text-xs font-semibold text-muted-foreground">
          <EntryBulletIcon
            type={draft.type}
            status={draft.status}
            className="mr-1 size-4 shrink-0 text-foreground"
          />

          <div className="relative inline-flex items-center">
            <select
              id="entry-detail-type"
              aria-label="Type"
              disabled={isBusy}
              value={draft.type}
              onChange={(event) => {
                const value = event.target.value;
                if (isEntryType(value)) {
                  onChangeDraft((prev) => ({ ...prev, type: value }));
                }
              }}
              className="appearance-none rounded-sm bg-transparent py-1 pl-1.5 pr-6 text-xs font-semibold text-muted-foreground transition-colors [field-sizing:content] hover:bg-muted hover:text-foreground disabled:opacity-50"
            >
              <option value="task">Task</option>
              <option value="event">Event</option>
              <option value="note">Note</option>
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute right-1.5 top-1/2 size-3 -translate-y-1/2 opacity-70"
            />
          </div>

          <span aria-hidden="true" className="opacity-50">
            ,
          </span>

          <div className="relative inline-flex items-center">
            <select
              id="entry-detail-status"
              aria-label="Status"
              disabled={isBusy}
              value={draft.status}
              onChange={(event) => {
                const value = event.target.value;
                if (isEntryStatus(value)) {
                  onChangeDraft((prev) => ({ ...prev, status: value }));
                }
              }}
              className="appearance-none rounded-sm bg-transparent py-1 pl-1.5 pr-6 text-xs font-semibold text-muted-foreground transition-colors [field-sizing:content] hover:bg-muted hover:text-foreground disabled:opacity-50"
            >
              <option value="open">Open</option>
              <option value="waiting">Waiting</option>
              <option value="someday">Someday</option>
              <option value="done">Done</option>
              <option value="dropped">Dropped</option>
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute right-1.5 top-1/2 size-3 -translate-y-1/2 opacity-70"
            />
          </div>
        </div>
      </div>

      {/* Scrollable content body */}
      <div className="flex-1 overflow-y-auto px-4 pb-6 pt-4 md:px-5 md:pb-5">
        {/* Title & Body */}
        <div className="space-y-2">
          <div>
            <Label htmlFor="entry-detail-title" className="sr-only">
              Title
            </Label>
            <Input
              id="entry-detail-title"
              disabled={isBusy}
              value={draft.title}
              onChange={(event) =>
                onChangeDraft((prev) => ({ ...prev, title: event.target.value }))
              }
              required
              className="h-auto px-3 py-2 text-lg font-extrabold leading-[1.45] tracking-tight md:-mx-2 md:w-[calc(100%+1rem)] md:border-transparent md:bg-transparent md:px-2 md:py-1 md:text-[1.1875rem] md:hover:border-input/60 md:hover:bg-muted/40 md:focus-visible:border-input md:focus-visible:bg-background"
            />
          </div>

          <div>
            <Label htmlFor="entry-detail-body" className="sr-only">
              Body
            </Label>
            <textarea
              id="entry-detail-body"
              rows={3}
              disabled={isBusy}
              value={draft.body}
              onChange={(event) => onChangeDraft((prev) => ({ ...prev, body: event.target.value }))}
              placeholder="Optional Markdown details..."
              className="w-full rounded-md surface-sheet border border-input px-3 py-2 text-base leading-relaxed placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
            />
          </div>
        </div>

        {/* Divided property rows: consistent top-left label rail */}
        <div className="mt-4 divide-y border-y">
          {/* Date */}
          <div className="space-y-2 py-3">
            <Label className="block text-xs font-semibold text-muted-foreground">Date</Label>
            <SegmentedControl
              label="Date precision"
              options={DATE_PRECISION_OPTIONS}
              value={draft.dateDraft.precision}
              disabled={isBusy}
              onChange={handleDateModeChange}
            />

            {draft.dateDraft.precision === "none" ? null : (
              <div className="grid grid-cols-2 gap-2">
                <DatePicker
                  label="Date"
                  precision={draft.dateDraft.precision}
                  value={draft.dateDraft.date}
                  today={today}
                  disabled={isBusy}
                  onSelect={(date) =>
                    onChangeDraft((prev) => ({
                      ...prev,
                      dateDraft: setEntryDateValue(prev.dateDraft, date),
                    }))
                  }
                />
                {draft.dateDraft.precision === "day" ? (
                  <Input
                    aria-label="Time"
                    type="time"
                    disabled={isBusy}
                    value={draft.dateDraft.time}
                    onChange={(event) =>
                      onChangeDraft((prev) => ({
                        ...prev,
                        dateDraft: setEntryTimeValue(prev.dateDraft, event.target.value),
                      }))
                    }
                  />
                ) : null}
              </div>
            )}
          </div>

          {/* Deadline */}
          <div className="space-y-1.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <Label
                htmlFor="entry-detail-deadline"
                className="text-xs font-semibold text-muted-foreground"
              >
                Deadline
              </Label>
              {draft.deadline.length > 0 ? (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onChangeDraft((prev) => ({ ...prev, deadline: "" }))}
                  className="rounded-sm px-1.5 py-0.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
                >
                  Clear
                </button>
              ) : null}
            </div>
            <DatePicker
              id="entry-detail-deadline"
              label="Deadline"
              precision="day"
              value={draft.deadline}
              today={today}
              disabled={isBusy}
              onSelect={(deadline) => onChangeDraft((prev) => ({ ...prev, deadline }))}
            />
          </div>

          {/* Area */}
          <div className="space-y-1.5 py-3">
            <Label
              htmlFor="entry-detail-area"
              className="block text-xs font-semibold text-muted-foreground"
            >
              Area
            </Label>
            <Select
              id="entry-detail-area"
              disabled={isBusy}
              value={draft.areaId}
              onChange={(event) =>
                onChangeDraft((prev) => ({ ...prev, areaId: event.target.value }))
              }
            >
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </Select>
          </div>

          {/* Tags */}
          <div className="space-y-2 py-3">
            <Label
              htmlFor="entry-detail-tags"
              className="block text-xs font-semibold text-muted-foreground"
            >
              Tags
            </Label>
            <TagInput
              id="entry-detail-tags"
              value={draft.tags}
              disabled={isBusy}
              onChange={(nextTags) => onChangeDraft((prev) => ({ ...prev, tags: nextTags }))}
              availableTags={availableTags}
            />
          </div>
        </div>

        {/* Actions block: Mark done + 2x2 grid */}
        <fieldset aria-label="Entry actions" className="min-w-0 space-y-2 pt-4">
          <Button
            type="button"
            variant={saveIsPrimary ? "outline" : "default"}
            disabled={isBusy}
            onClick={() => handleQuickStatus("done")}
            className="h-11 w-full font-bold md:h-10"
          >
            {isDone ? <RotateCcw className="size-4" /> : <Check className="size-4" />}
            {isDone ? "Reopen" : "Mark done"}
          </Button>

          <div className="grid grid-cols-2 gap-2">
            <QuickDatePopover
              entryTitle={entry.title}
              date={currentDatePatch.date}
              time={currentDatePatch.time}
              today={today}
              disabled={isBusy}
              variant="detail"
              onApply={handleQuickDate}
            />
            {SECONDARY_STATUS_ACTIONS.map(({ status, label }) => {
              const active = draft.status === status;
              return (
                <Button
                  key={status}
                  type="button"
                  variant="outline"
                  aria-pressed={active}
                  disabled={isBusy}
                  onClick={() => handleQuickStatus(status)}
                  className={cn(
                    "h-11 w-full font-bold md:h-9 md:text-xs",
                    active && "border-primary tint",
                  )}
                >
                  {label}
                </Button>
              );
            })}
          </div>
        </fieldset>

        {/* Phone-only quiet Delete row */}
        <div className="pt-3 md:hidden">{renderDeleteControl("phone")}</div>
      </div>

      {/* Sticky bottom footer */}
      <div className="shrink-0 space-y-2.5 border-t surface-detail px-4 pb-safe-4 pt-3 md:px-5 md:pt-3.5">
        {errorMessage ? (
          <Alert>
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{errorMessage}</span>
          </Alert>
        ) : null}

        <div className="hidden items-center justify-between gap-2 md:flex">
          {renderDeleteControl("desktop")}

          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" disabled={isBusy} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              variant={saveIsPrimary ? "default" : "outline"}
              disabled={isBusy}
            >
              {updateMutation.isPending ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 md:hidden">
          <Button
            type="button"
            variant="ghost"
            disabled={isBusy}
            onClick={onClose}
            className="h-11"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant={saveIsPrimary ? "default" : "outline"}
            disabled={isBusy}
            className="h-11"
          >
            {updateMutation.isPending ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>
    </form>
  );
}
