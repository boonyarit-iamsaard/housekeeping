import { Trash2, X } from "lucide-react";
import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Entry, EntryStatus, EntryType } from "@/core/api/generated/types.gen";
import type { DateDraftPrecision, EntryDateDraft } from "./date-draft";
import {
  createEntryDateDraft,
  setEntryDatePrecision,
  setEntryDateValue,
  setEntryTimeValue,
  toEntryDatePatch,
} from "./date-draft";
import { getLocalToday } from "./dates";
import {
  useAreasQuery,
  useDeleteEntryMutation,
  useTagsQuery,
  useUpdateEntryMutation,
} from "./queries";
import { TagInput } from "./tag-input";

export interface EntryDetailSheetProps {
  entry: Entry | null;
  onClose: () => void;
}

export function EntryDetailSheet({ entry, onClose }: Readonly<EntryDetailSheetProps>) {
  useEffect(() => {
    if (entry === null) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [entry, onClose]);

  if (entry === null) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end bg-black/40 md:items-stretch"
      role="dialog"
      aria-modal="true"
      aria-label="Edit entry"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-xl border-t border-border bg-card p-5 shadow-xl md:h-full md:max-h-none md:max-w-md md:rounded-none md:border-l md:border-t-0">
        <EntryDetailForm key={`${entry.id}:${entry.updatedAt}`} entry={entry} onClose={onClose} />
      </div>
    </div>
  );
}

interface EntryDetailFormProps {
  entry: Entry;
  onClose: () => void;
}

function EntryDetailForm({ entry, onClose }: Readonly<EntryDetailFormProps>) {
  const { data: areas = [] } = useAreasQuery();
  const { data: availableTags = [] } = useTagsQuery();
  const updateMutation = useUpdateEntryMutation();
  const deleteMutation = useDeleteEntryMutation();

  const today = getLocalToday();
  const [title, setTitle] = useState(entry.title);
  const [body, setBody] = useState(entry.body);
  const [type, setType] = useState<EntryType>(entry.type);
  const [status, setStatus] = useState<EntryStatus>(entry.status);
  const [areaId, setAreaId] = useState(entry.area.id);
  const [selectedTags, setSelectedTags] = useState<string[]>(entry.tags.map((tag) => tag.name));
  const [dateDraft, setDateDraft] = useState<EntryDateDraft>(() =>
    createEntryDateDraft({ date: entry.date, time: entry.time }),
  );
  const [deadline, setDeadline] = useState(entry.deadline ?? "");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  function handleDateModeChange(mode: DateDraftPrecision) {
    setDateDraft((prev) => setEntryDatePrecision({ draft: prev, precision: mode, today }));
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (trimmedTitle.length === 0) {
      setErrorMessage("Title is required.");
      return;
    }
    setErrorMessage(null);

    const { date: nextDate, time: nextTime } = toEntryDatePatch(dateDraft);
    const nextDeadline = deadline.length > 0 ? deadline : null;

    try {
      await updateMutation.mutateAsync({
        id: entry.id,
        body: {
          title: trimmedTitle,
          body,
          type,
          status,
          areaId,
          tags: selectedTags,
          date: nextDate,
          time: nextTime,
          deadline: nextDeadline,
        },
      });
      onClose();
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : "Could not update entry.");
    }
  }

  async function handleDelete() {
    setErrorMessage(null);
    try {
      await deleteMutation.mutateAsync(entry.id);
      onClose();
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : "Could not delete entry.");
    }
  }

  return (
    <form onSubmit={handleSave} className="flex h-full flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">Entry details</h2>
        <button
          type="button"
          aria-label="Close entry details"
          onClick={onClose}
          className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>

      {errorMessage ? <p className="text-sm text-destructive">{errorMessage}</p> : null}

      <div className="space-y-1.5">
        <Label htmlFor="entry-detail-title">Title</Label>
        <Input
          id="entry-detail-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="entry-detail-body">Body</Label>
        <textarea
          id="entry-detail-body"
          rows={4}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Optional Markdown notes..."
          className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="entry-detail-type">Type</Label>
          <select
            id="entry-detail-type"
            value={type}
            onChange={(event) => setType(event.target.value as EntryType)}
            className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm"
          >
            <option value="task">Task</option>
            <option value="event">Event</option>
            <option value="note">Note</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="entry-detail-status">Status</Label>
          <select
            id="entry-detail-status"
            value={status}
            onChange={(event) => setStatus(event.target.value as EntryStatus)}
            className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm"
          >
            <option value="open">Open</option>
            <option value="waiting">Waiting</option>
            <option value="someday">Someday</option>
            <option value="done">Done</option>
            <option value="dropped">Dropped</option>
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="entry-detail-area">Area</Label>
        <select
          id="entry-detail-area"
          value={areaId}
          onChange={(event) => setAreaId(event.target.value)}
          className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm"
        >
          {areas.map((area) => (
            <option key={area.id} value={area.id}>
              {area.name}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="entry-detail-tags">Tags</Label>
        <TagInput
          id="entry-detail-tags"
          value={selectedTags}
          onChange={setSelectedTags}
          availableTags={availableTags}
        />
      </div>

      <div className="space-y-2">
        <Label>Date</Label>
        <div className="flex gap-1.5">
          {(["none", "day", "month"] as const).map((mode) => (
            <Button
              key={mode}
              type="button"
              size="sm"
              variant={dateDraft.precision === mode ? "default" : "outline"}
              onClick={() => handleDateModeChange(mode)}
              className="capitalize"
            >
              {mode === "none" ? "None (Inbox)" : mode}
            </Button>
          ))}
        </div>
        {dateDraft.precision === "day" ? (
          <div className="grid grid-cols-2 gap-3">
            <Input
              aria-label="Date value"
              type="date"
              value={dateDraft.date}
              onChange={(event) =>
                setDateDraft((prev) => setEntryDateValue(prev, event.target.value))
              }
            />
            <Input
              aria-label="Time"
              type="time"
              value={dateDraft.time}
              onChange={(event) =>
                setDateDraft((prev) => setEntryTimeValue(prev, event.target.value))
              }
            />
          </div>
        ) : null}
        {dateDraft.precision === "month" ? (
          <Input
            aria-label="Month value"
            type="month"
            value={dateDraft.date.slice(0, 7)}
            onChange={(event) =>
              setDateDraft((prev) => setEntryDateValue(prev, event.target.value))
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
            value={deadline}
            onChange={(event) => setDeadline(event.target.value)}
          />
          {deadline.length > 0 ? (
            <Button type="button" variant="outline" size="sm" onClick={() => setDeadline("")}>
              Clear
            </Button>
          ) : null}
        </div>
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-4">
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
              onClick={() => setConfirmingDelete(false)}
            >
              Cancel
            </Button>
          </div>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setConfirmingDelete(true)}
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
