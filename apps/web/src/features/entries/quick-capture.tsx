import type { LucideIcon } from "lucide-react";
import { Calendar, Plus, X } from "lucide-react";
import type { SubmitEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CreateEntryRequest } from "@/core/api/generated/types.gen";
import { createIdempotencyKey } from "@/core/api/http";
import { formatDisplayDate } from "./dates";
import { useAreasQuery, useCreateEntryMutation, useTagsQuery } from "./queries";
import { STATUS_DISPLAY } from "./status-display";
import type { ViewFilterSearch } from "./view-search";

export type QuickCaptureStatus = "open" | "waiting" | "someday";

export interface QuickCaptureProps {
  /** Pre-filled date chip (`YYYY-MM-DD` or `YYYY-MM`) for view-aware capture, or `null` for Inbox. */
  defaultDate: string | null;
  /** Pre-filled status chip for view-aware capture (`waiting` or `someday`), defaulting to `open`. */
  defaultStatus?: QuickCaptureStatus;
  /** The view's active filter, pre-filled as Area and Tag chips. */
  filter?: Readonly<ViewFilterSearch>;
  placeholder: string;
  autoFocus?: boolean;
  onCreated?: () => void;
}

export function QuickCapture({
  defaultDate,
  defaultStatus = "open",
  filter = {},
  placeholder,
  autoFocus = false,
  onCreated,
}: Readonly<QuickCaptureProps>) {
  const [title, setTitle] = useState("");
  const [activeDate, setActiveDate] = useState<string | null>(defaultDate);
  const [seenDefaultDate, setSeenDefaultDate] = useState(defaultDate);
  const [activeStatus, setActiveStatus] = useState<QuickCaptureStatus>(defaultStatus);
  const [removedAreaId, setRemovedAreaId] = useState<string>();
  const [removedTagId, setRemovedTagId] = useState<string>();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const lastAttemptRef = useRef<{ idempotencyKey: string; content: string } | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const createMutation = useCreateEntryMutation();
  const { data: areas = [] } = useAreasQuery();
  const { data: tags = [] } = useTagsQuery();

  // Past midnight Today's default is a new day, and an untouched chip moves with it.
  if (seenDefaultDate !== defaultDate) {
    setSeenDefaultDate(defaultDate);
    if (activeDate === seenDefaultDate) {
      setActiveDate(defaultDate);
    }
  }

  // A removed chip stays away only until its filter changes.
  if (removedAreaId !== undefined && removedAreaId !== filter.areaId) {
    setRemovedAreaId(undefined);
  }
  if (removedTagId !== undefined && removedTagId !== filter.tagId) {
    setRemovedTagId(undefined);
  }

  // Only what a chip can name is sent, so an unknown filter is never applied silently.
  const activeArea = areas.find(({ id }) => id === filter.areaId && id !== removedAreaId);
  const activeTag = tags.find(({ id }) => id === filter.tagId && id !== removedTagId);

  // React's autoFocus runs before a surrounding dialog opens, when the input cannot take focus.
  useEffect(() => {
    if (autoFocus) {
      titleRef.current?.focus();
    }
  }, [autoFocus]);

  function handleTitleChange(value: string) {
    setTitle(value);
    setErrorMessage(null);
  }

  function handleClearDate() {
    setActiveDate(null);
    setErrorMessage(null);
  }

  function handleClearStatus() {
    setActiveStatus("open");
    setErrorMessage(null);
  }

  function handleClearArea() {
    setRemovedAreaId(filter.areaId);
    setErrorMessage(null);
  }

  function handleClearTag() {
    setRemovedTagId(filter.tagId);
    setErrorMessage(null);
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (trimmed.length === 0 || createMutation.isPending) {
      return;
    }
    setErrorMessage(null);
    const body: CreateEntryRequest = {
      title: trimmed,
      date: activeDate,
      status: activeStatus,
      areaId: activeArea?.id,
      tags: activeTag === undefined ? undefined : [activeTag.name],
    };
    // An unchanged retry keeps its key, so a save whose answer was lost is not repeated.
    const content = JSON.stringify(body);
    if (lastAttemptRef.current?.content !== content) {
      lastAttemptRef.current = { idempotencyKey: createIdempotencyKey(), content };
    }
    try {
      await createMutation.mutateAsync({
        idempotencyKey: lastAttemptRef.current.idempotencyKey,
        body,
      });
      lastAttemptRef.current = null;
      setTitle("");
      setActiveDate(defaultDate);
      setActiveStatus(defaultStatus);
      setRemovedAreaId(undefined);
      setRemovedTagId(undefined);
      onCreated?.();
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : "Could not save entry.");
    }
  }

  const hasStatusChip = activeStatus === "waiting" || activeStatus === "someday";

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <div className="flex items-center gap-2 rounded-lg surface-sheet border border-input p-1 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ring">
        <Input
          ref={titleRef}
          aria-label="Entry title"
          placeholder={placeholder}
          value={title}
          onChange={(event) => handleTitleChange(event.target.value)}
          className="border-0 bg-transparent outline-none"
        />
        <Button
          type="submit"
          size="sm"
          disabled={title.trim().length === 0 || createMutation.isPending}
        >
          <Plus className="size-4" />
          Add
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {activeDate === null && !hasStatusChip ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-muted-foreground">
            Inbox
          </span>
        ) : null}

        {hasStatusChip ? (
          <CaptureChip
            icon={STATUS_DISPLAY[activeStatus].icon}
            label={STATUS_DISPLAY[activeStatus].label}
            clearLabel="Clear default status"
            onClear={handleClearStatus}
          />
        ) : null}

        {activeDate !== null ? (
          <CaptureChip
            icon={Calendar}
            label={formatDisplayDate(activeDate)}
            clearLabel="Clear default date"
            onClear={handleClearDate}
          />
        ) : null}

        {activeArea !== undefined ? (
          <CaptureChip
            label={activeArea.name}
            clearLabel="Clear default area"
            onClear={handleClearArea}
          />
        ) : null}

        {activeTag !== undefined ? (
          <CaptureChip
            label={`#${activeTag.name}`}
            clearLabel="Clear default tag"
            onClear={handleClearTag}
          />
        ) : null}

        {errorMessage ? <span className="text-destructive">{errorMessage}</span> : null}
      </div>
    </form>
  );
}

interface CaptureChipProps {
  icon?: LucideIcon | null;
  label: string;
  clearLabel: string;
  onClear: () => void;
}

function CaptureChip({ icon: Icon, label, clearLabel, onClear }: Readonly<CaptureChipProps>) {
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-full tint px-2.5 py-0.5">
      {Icon ? <Icon className="size-3 shrink-0" /> : null}
      <span className="truncate">{label}</span>
      <button
        type="button"
        aria-label={clearLabel}
        onClick={onClear}
        className="ml-0.5 shrink-0 rounded-full p-1.5 hover:bg-current/10"
      >
        <X className="size-3" />
      </button>
    </span>
  );
}
