import { Calendar, Hourglass, Plus, Sparkles, X } from "lucide-react";
import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createIdempotencyKey } from "@/core/api/http";
import { formatDisplayDate } from "./dates";
import { useCreateEntryMutation } from "./queries";

export type QuickCaptureStatus = "open" | "waiting" | "someday";

export interface QuickCaptureProps {
  /** Pre-filled date chip (`YYYY-MM-DD`) for view-aware capture, or `null` for Inbox. */
  defaultDate: string | null;
  /** Pre-filled status chip for view-aware capture (`waiting` or `someday`), defaulting to `open`. */
  defaultStatus?: QuickCaptureStatus;
  placeholder: string;
  autoFocus?: boolean;
  onCreated?: () => void;
}

export function QuickCapture({
  defaultDate,
  defaultStatus = "open",
  placeholder,
  autoFocus = false,
  onCreated,
}: Readonly<QuickCaptureProps>) {
  const [title, setTitle] = useState("");
  const [activeDate, setActiveDate] = useState<string | null>(defaultDate);
  const [activeStatus, setActiveStatus] = useState<QuickCaptureStatus>(defaultStatus);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const draftKeyRef = useRef<string>(createIdempotencyKey());
  const titleRef = useRef<HTMLInputElement>(null);
  const createMutation = useCreateEntryMutation();

  // React's autoFocus runs before a surrounding dialog opens, when the input cannot take focus.
  useEffect(() => {
    if (autoFocus) {
      titleRef.current?.focus();
    }
  }, [autoFocus]);

  function clearError() {
    if (errorMessage !== null) {
      draftKeyRef.current = createIdempotencyKey();
      setErrorMessage(null);
    }
  }

  function handleTitleChange(value: string) {
    setTitle(value);
    clearError();
  }

  function handleClearDate() {
    setActiveDate(null);
    clearError();
  }

  function handleClearStatus() {
    setActiveStatus("open");
    clearError();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (trimmed.length === 0 || createMutation.isPending) {
      return;
    }
    setErrorMessage(null);
    try {
      await createMutation.mutateAsync({
        idempotencyKey: draftKeyRef.current,
        body: {
          title: trimmed,
          date: activeDate,
          status: activeStatus,
        },
      });
      draftKeyRef.current = createIdempotencyKey();
      setTitle("");
      setActiveDate(defaultDate);
      setActiveStatus(defaultStatus);
      onCreated?.();
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : "Could not save entry.");
    }
  }

  const hasStatusChip = activeStatus === "waiting" || activeStatus === "someday";

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <div className="flex items-center gap-2 rounded-lg border border-input bg-background p-1 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ring">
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
          <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-secondary-foreground">
            {activeStatus === "waiting" ? (
              <Hourglass className="size-3" />
            ) : (
              <Sparkles className="size-3" />
            )}
            {activeStatus === "waiting" ? "Waiting" : "Someday"}
            <button
              type="button"
              aria-label="Clear default status"
              onClick={handleClearStatus}
              className="ml-0.5 rounded-full p-1.5 hover:bg-background/60"
            >
              <X className="size-3" />
            </button>
          </span>
        ) : null}

        {activeDate !== null ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-secondary-foreground">
            <Calendar className="size-3" />
            {formatDisplayDate(activeDate)}
            <button
              type="button"
              aria-label="Clear default date"
              onClick={handleClearDate}
              className="ml-0.5 rounded-full p-1.5 hover:bg-background/60"
            >
              <X className="size-3" />
            </button>
          </span>
        ) : null}

        {errorMessage ? <span className="text-destructive">{errorMessage}</span> : null}
      </div>
    </form>
  );
}
