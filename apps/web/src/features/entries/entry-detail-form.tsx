import { Ban, Check, Hourglass, Sparkles, Trash2 } from "lucide-react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { Entry, EntryStatus, EntryType } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import type { DateDraftPrecision } from "./date-draft";
import { setEntryDatePrecision, setEntryDateValue, setEntryTimeValue } from "./date-draft";
import { getLocalNextMonth, getLocalNextWeek, getLocalToday, getLocalTomorrow } from "./dates";
import type { EntryDetailDraft } from "./entry-detail-draft";
import { toUpdateEntryRequest } from "./entry-detail-draft";
import {
  useAreasQuery,
  useDeleteEntryMutation,
  useTagsQuery,
  useUpdateEntryMutation,
} from "./queries";
import { TagInput } from "./tag-input";
import { useUndo } from "./use-undo";
import { createEntryUndoAction } from "./undo-model";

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

const PHONE_STATUS_ACTIONS: readonly {
  status: Exclude<EntryStatus, "open">;
  label: string;
  icon: typeof Check;
}[] = [
  { status: "done", label: "Done", icon: Check },
  { status: "waiting", label: "Waiting", icon: Hourglass },
  { status: "someday", label: "Someday", icon: Sparkles },
  { status: "dropped", label: "Dropped", icon: Ban },
];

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
  const { showUndo, clearUndoForEntry } = useUndo();

  const today = getLocalToday();
  const datePresets = [
    { label: "Today", value: today },
    { label: "Tomorrow", value: getLocalTomorrow(today) },
    { label: "Next week", value: getLocalNextWeek(today) },
    { label: "Next month", value: getLocalNextMonth(today) },
  ] as const;

  function handleDateModeChange(mode: DateDraftPrecision) {
    onChangeDraft((prev) => ({
      ...prev,
      dateDraft: setEntryDatePrecision({ draft: prev.dateDraft, precision: mode, today }),
    }));
  }

  function handleDatePreset(targetDate: string) {
    onChangeDraft((prev) => ({
      ...prev,
      dateDraft: {
        precision: "day",
        date: targetDate,
        time: prev.dateDraft.precision === "day" ? prev.dateDraft.time : "",
      },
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
      const action = createEntryUndoAction({ entry, next: updated });
      if (action !== null) {
        showUndo(action);
      }
      onSaved();
    } catch (error: unknown) {
      onChangeErrorMessage(error instanceof Error ? error.message : "Could not update entry.");
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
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
      const action = createEntryUndoAction({ entry, next: updated });
      if (action !== null) {
        showUndo(action);
      }
      onSaved();
    } catch (error: unknown) {
      onChangeErrorMessage(error instanceof Error ? error.message : "Could not update entry.");
    }
  }

  async function handleDelete() {
    onChangeErrorMessage(null);
    try {
      await deleteMutation.mutateAsync(entry.id);
      clearUndoForEntry(entry.id);
      onDeleted();
    } catch (error: unknown) {
      onChangeErrorMessage(error instanceof Error ? error.message : "Could not delete entry.");
    }
  }

  return (
    <form onSubmit={handleSave} className="flex flex-1 flex-col gap-4">
      {/* Phone-only one-tap status actions moved out of the row */}
      <div className="grid grid-cols-4 gap-1.5 md:hidden" role="group" aria-label="Quick status">
        {PHONE_STATUS_ACTIONS.map(({ status, label, icon: Icon }) => {
          const active = draft.status === status;
          return (
            <button
              key={status}
              type="button"
              aria-pressed={active}
              disabled={updateMutation.isPending}
              onClick={() => handleQuickStatus(status)}
              className={cn(
                "flex items-center justify-center gap-1 rounded-md border px-2 py-2 text-xs font-medium transition-colors disabled:opacity-50",
                active
                  ? "border-primary bg-secondary text-secondary-foreground"
                  : "border-input bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {errorMessage ? <p className="text-sm text-destructive">{errorMessage}</p> : null}

      <div className="space-y-1.5">
        <Label htmlFor="entry-detail-title">Title</Label>
        <Input
          id="entry-detail-title"
          value={draft.title}
          onChange={(event) => onChangeDraft((prev) => ({ ...prev, title: event.target.value }))}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="entry-detail-body">Body</Label>
        <textarea
          id="entry-detail-body"
          rows={4}
          value={draft.body}
          onChange={(event) => onChangeDraft((prev) => ({ ...prev, body: event.target.value }))}
          placeholder="Optional Markdown details..."
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-base md:text-sm"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="entry-detail-type">Type</Label>
          <Select
            id="entry-detail-type"
            value={draft.type}
            onChange={(event) => {
              const value = event.target.value;
              if (isEntryType(value)) {
                onChangeDraft((prev) => ({ ...prev, type: value }));
              }
            }}
          >
            <option value="task">Task</option>
            <option value="event">Event</option>
            <option value="note">Note</option>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="entry-detail-status">Status</Label>
          <Select
            id="entry-detail-status"
            value={draft.status}
            onChange={(event) => {
              const value = event.target.value;
              if (isEntryStatus(value)) {
                onChangeDraft((prev) => ({ ...prev, status: value }));
              }
            }}
          >
            <option value="open">Open</option>
            <option value="waiting">Waiting</option>
            <option value="someday">Someday</option>
            <option value="done">Done</option>
            <option value="dropped">Dropped</option>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="entry-detail-area">Area</Label>
        <Select
          id="entry-detail-area"
          value={draft.areaId}
          onChange={(event) => onChangeDraft((prev) => ({ ...prev, areaId: event.target.value }))}
        >
          {areas.map((area) => (
            <option key={area.id} value={area.id}>
              {area.name}
            </option>
          ))}
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="entry-detail-tags">Tags</Label>
        <TagInput
          id="entry-detail-tags"
          value={draft.tags}
          onChange={(nextTags) => onChangeDraft((prev) => ({ ...prev, tags: nextTags }))}
          availableTags={availableTags}
        />
      </div>

      <div className="space-y-2">
        <Label>Date</Label>
        <div className="flex flex-wrap gap-1.5">
          {(["none", "day", "month"] as const).map((mode) => (
            <Button
              key={mode}
              type="button"
              size="sm"
              variant={draft.dateDraft.precision === mode ? "default" : "outline"}
              onClick={() => handleDateModeChange(mode)}
              className="capitalize"
            >
              {mode === "none" ? "None (Inbox)" : mode}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5 md:hidden" role="group" aria-label="Quick date">
          {datePresets.map((preset) => (
            <Button
              key={preset.label}
              type="button"
              size="sm"
              variant="outline"
              onClick={() => handleDatePreset(preset.value)}
            >
              {preset.label}
            </Button>
          ))}
        </div>

        {draft.dateDraft.precision === "day" ? (
          <div className="grid grid-cols-2 gap-3">
            <Input
              aria-label="Date value"
              type="date"
              value={draft.dateDraft.date}
              onChange={(event) =>
                onChangeDraft((prev) => ({
                  ...prev,
                  dateDraft: setEntryDateValue(prev.dateDraft, event.target.value),
                }))
              }
            />
            <Input
              aria-label="Time"
              type="time"
              value={draft.dateDraft.time}
              onChange={(event) =>
                onChangeDraft((prev) => ({
                  ...prev,
                  dateDraft: setEntryTimeValue(prev.dateDraft, event.target.value),
                }))
              }
            />
          </div>
        ) : null}
        {draft.dateDraft.precision === "month" ? (
          <Input
            aria-label="Month value"
            type="month"
            value={draft.dateDraft.date}
            onChange={(event) =>
              onChangeDraft((prev) => ({
                ...prev,
                dateDraft: setEntryDateValue(prev.dateDraft, event.target.value),
              }))
            }
          />
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="entry-detail-deadline">Deadline</Label>
        <div className="flex gap-2">
          <Input
            id="entry-detail-deadline"
            type="date"
            value={draft.deadline}
            onChange={(event) =>
              onChangeDraft((prev) => ({ ...prev, deadline: event.target.value }))
            }
          />
          {draft.deadline.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onChangeDraft((prev) => ({ ...prev, deadline: "" }))}
            >
              Clear
            </Button>
          ) : null}
        </div>
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 border-t pt-4">
        {confirmingDelete ? (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
            >
              Confirm delete
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onChangeConfirmingDelete(false)}
            >
              Cancel
            </Button>
          </div>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onChangeConfirmingDelete(true)}
            className="text-destructive hover:text-destructive"
          >
            <Trash2 className="size-4" />
            Delete
          </Button>
        )}

        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={updateMutation.isPending}>
            Save
          </Button>
        </div>
      </div>
    </form>
  );
}
