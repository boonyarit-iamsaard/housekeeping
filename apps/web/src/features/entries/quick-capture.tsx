import type { LucideIcon } from "lucide-react";
import { AlertCircle, Calendar, X } from "lucide-react";
import type { ReactNode, SubmitEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { AddBox } from "@/components/ui/add-box";
import { Alert } from "@/components/ui/alert";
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
  /** The view's filter controls, which share the chips' line to save height. */
  filterControls?: ReactNode;
}

export function QuickCapture({
  defaultDate,
  defaultStatus = "open",
  filter = {},
  placeholder,
  autoFocus = false,
  onCreated,
  filterControls,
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
    setActiveDate((date) => (date === seenDefaultDate ? defaultDate : date));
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
  const hasAnyChip =
    hasStatusChip || activeDate !== null || activeArea !== undefined || activeTag !== undefined;
  const isPending = createMutation.isPending;

  return (
    <form onSubmit={handleSubmit} className="space-y-2.5">
      <AddBox
        ref={titleRef}
        ariaLabel="Entry title"
        placeholder={placeholder}
        value={title}
        disabled={isPending}
        isPending={isPending}
        onChange={handleTitleChange}
      />

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {hasAnyChip ? (
          <span className="font-semibold text-muted-foreground">Adds to</span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 font-semibold text-muted-foreground">
            Adds to Inbox
          </span>
        )}

        {hasStatusChip ? (
          <CaptureChip
            icon={STATUS_DISPLAY[activeStatus].icon}
            label={STATUS_DISPLAY[activeStatus].label}
            clearLabel={`Don't add to ${STATUS_DISPLAY[activeStatus].label}`}
            disabled={isPending}
            onClear={handleClearStatus}
          />
        ) : null}

        {activeDate !== null ? (
          <CaptureChip
            icon={Calendar}
            label={formatDisplayDate(activeDate)}
            clearLabel={`Don't add to ${formatDisplayDate(activeDate)}`}
            disabled={isPending}
            onClear={handleClearDate}
          />
        ) : null}

        {activeArea !== undefined ? (
          <CaptureChip
            label={activeArea.name}
            clearLabel={`Don't add to ${activeArea.name}`}
            disabled={isPending}
            onClear={handleClearArea}
          />
        ) : null}

        {activeTag !== undefined ? (
          <CaptureChip
            label={`#${activeTag.name}`}
            clearLabel={`Don't add to #${activeTag.name}`}
            disabled={isPending}
            onClear={handleClearTag}
          />
        ) : null}

        {filterControls ? <div className="ml-auto">{filterControls}</div> : null}
      </div>

      {errorMessage ? (
        <Alert>
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{errorMessage}</span>
        </Alert>
      ) : null}
    </form>
  );
}

interface CaptureChipProps {
  icon?: LucideIcon | null;
  label: string;
  clearLabel: string;
  disabled?: boolean;
  onClear: () => void;
}

function CaptureChip({
  icon: Icon,
  label,
  clearLabel,
  disabled = false,
  onClear,
}: Readonly<CaptureChipProps>) {
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-full tint pl-3 pr-0 font-semibold hover-only:py-0.5 hover-only:pl-2.5 hover-only:pr-1">
      {Icon ? <Icon className="size-3 shrink-0" /> : null}
      <span className="truncate">{label}</span>
      <button
        type="button"
        aria-label={clearLabel}
        disabled={disabled}
        onClick={onClear}
        className="ml-0.5 flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-current/10 hover-only:size-6 disabled:opacity-50"
      >
        <X className="size-3" />
      </button>
    </span>
  );
}
