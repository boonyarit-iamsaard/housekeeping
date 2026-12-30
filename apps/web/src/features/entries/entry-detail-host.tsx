import { useBlocker } from "@tanstack/react-router";
import { AlertCircle } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Entry, EntryType } from "@/core/api/generated/types.gen";
import { getApiErrorMessage } from "@/core/api/http";
import { useEscapeLayer } from "@/core/ui/escape-stack";
import { ModalOverlay } from "@/core/ui/modal-overlay";
import { useMediaQuery } from "@/core/ui/use-media-query";
import { EntryBulletIcon } from "./entry-bullet";
import type { EntryDetailDraft } from "./entry-detail-draft";
import {
  createEntryDetailDraft,
  isEntryDetailDraftDirty,
  rebaseEntryDetailDraft,
} from "./entry-detail-draft";
import { EntryDetailForm } from "./entry-detail-form";
import { EntryDetailHeader } from "./entry-detail-header";
import {
  isEntryNotFoundProblem,
  useDeleteEntryMutation,
  useEntryQuery,
  useUpdateEntryMutation,
} from "./queries";
import { STATUS_DISPLAY } from "./status-display";
import type { CloseEntryOptions } from "./use-open-entry";
import type { ReviewSnapshot } from "./use-review-queue";
import { useReviewQueue } from "./use-review-queue";

const ENTRY_TYPE_OPTIONS = [
  { value: "task", label: "Task" },
  { value: "event", label: "Event" },
  { value: "note", label: "Note" },
] as const satisfies readonly { value: EntryType; label: string }[];

function isEntryType(value: string): value is EntryType {
  return value === "task" || value === "event" || value === "note";
}

export interface EntryDetailHostProps {
  entryId: string | undefined;
  onClose: (options?: Readonly<CloseEntryOptions>) => void;
  onAdvance: (entryId: string) => void;
}

interface DraftSession {
  baseline: Entry;
  draft: EntryDetailDraft;
  confirmingDelete: boolean;
  errorMessage: string | null;
}

export function EntryDetailHost({ entryId, onClose, onAdvance }: Readonly<EntryDetailHostProps>) {
  const isDocked = useMediaQuery("(min-width: 80rem)");
  const { data: entry, isLoading, error, refetch } = useEntryQuery(entryId);
  const updateMutation = useUpdateEntryMutation();
  const deleteMutation = useDeleteEntryMutation();
  const isBusy = updateMutation.isPending || deleteMutation.isPending;
  const { resolveNextEntryId } = useReviewQueue();
  const [session, setSession] = useState<DraftSession | null>(null);
  const bypassBlockRef = useRef(false);
  const prevEntryIdRef = useRef<string | undefined>(undefined);
  const pendingAdvanceFocusRef = useRef<string | null>(null);

  // Reset bypass flag when switching entries or closing.
  useEffect(() => {
    bypassBlockRef.current = false;
  }, [entryId]);

  // Synchronize draft session with the fetched entry while preserving unsaved edits.
  if (entryId === undefined && session !== null) {
    setSession(null);
  } else if (entry !== undefined && entry.id === entryId) {
    const shouldResetSession =
      session?.baseline.id !== entry.id ||
      (session.baseline.updatedAt !== entry.updatedAt &&
        !isEntryDetailDraftDirty(session.baseline, session.draft));
    if (shouldResetSession) {
      setSession({
        baseline: entry,
        draft: createEntryDetailDraft(entry),
        confirmingDelete: false,
        errorMessage: null,
      });
    } else if (
      session.baseline.status !== entry.status ||
      session.baseline.date !== entry.date ||
      session.baseline.time !== entry.time
    ) {
      // Changed from its row, in bulk or by dragging while other edits are unsaved: saving must
      // not put the old values back.
      setSession({
        ...session,
        baseline: {
          ...session.baseline,
          status: entry.status,
          date: entry.date,
          time: entry.time,
        },
        draft: rebaseEntryDetailDraft({
          draft: session.draft,
          baseline: session.baseline,
          next: entry,
        }),
      });
    }
  }

  const activeSession = session !== null && session.baseline.id === entryId ? session : null;
  const hasLoadedSession = activeSession !== null;
  const isDirty =
    activeSession !== null && isEntryDetailDraftDirty(activeSession.baseline, activeSession.draft);

  // Move focus to the newly opened Entry's Title heading when advancing during review,
  // and keep focus inside overlay dialogs when swapping their loading header for the form.
  useLayoutEffect(() => {
    if (!hasLoadedSession || entryId === undefined) {
      return;
    }
    const container = isDocked
      ? document.querySelector<HTMLElement>('aside[aria-label="Entry details"]')
      : document.querySelector<HTMLDialogElement>('dialog[open][aria-label="Entry details"]');
    if (container === null) {
      return;
    }
    if (pendingAdvanceFocusRef.current === entryId) {
      pendingAdvanceFocusRef.current = null;
      if (container.querySelector("[data-undo-slot]")?.contains(document.activeElement)) {
        return;
      }
      container.querySelector<HTMLElement>("[data-entry-detail-heading]")?.focus();
      return;
    }
    if (isDocked) {
      return;
    }
    const active = document.activeElement;
    if (active === null || active === document.body || active === container) {
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Close entry details"]')
        ?.focus();
    }
  }, [isDocked, hasLoadedSession, entryId]);

  const blocker = useBlocker({
    // Sorting or filtering the list behind the details keeps the draft.
    shouldBlockFn: ({ current, next }) =>
      isDirty &&
      !bypassBlockRef.current &&
      (current.pathname !== next.pathname ||
        !("entry" in next.search) ||
        next.search.entry !== entryId),
    withResolver: true,
    enableBeforeUnload: isDirty,
  });

  // Escape closes the docked pane when no modal/popover/listbox is stacked above it.
  useEscapeLayer(isDocked && entryId !== undefined, () => {
    onClose();
  });

  // Return focus to the row trigger when details close, unless they reopen first.
  useEffect(() => {
    const prevId = prevEntryIdRef.current;
    prevEntryIdRef.current = entryId;
    if (prevId === undefined || entryId !== undefined) {
      return undefined;
    }
    const frame = requestAnimationFrame(() => {
      if (document.querySelector("dialog[open]") !== null) {
        return;
      }
      const trigger = document.querySelector<HTMLElement>(
        `[data-entry-trigger="${CSS.escape(prevId)}"]`,
      );
      trigger?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [entryId]);

  function handleSaved(snapshot: ReviewSnapshot | null) {
    bypassBlockRef.current = true;
    const nextId = resolveNextEntryId(snapshot, { deleted: false });
    if (nextId !== undefined) {
      pendingAdvanceFocusRef.current = nextId;
      onAdvance(nextId);
      return;
    }
    onClose();
  }

  function handleDeleted(snapshot: ReviewSnapshot | null) {
    bypassBlockRef.current = true;
    const nextId = resolveNextEntryId(snapshot, { deleted: true });
    if (nextId !== undefined) {
      pendingAdvanceFocusRef.current = nextId;
      onAdvance(nextId);
      return;
    }
    onClose({ replace: true });
  }

  function renderContent() {
    const header =
      activeSession !== null ? (
        <EntryDetailHeader
          heading={
            <h2 data-entry-detail-heading tabIndex={-1} className="sr-only outline-none">
              {activeSession.baseline.title}
            </h2>
          }
          onClose={() => onClose()}
        >
          <div className="flex min-w-0 items-center gap-0.5 text-xs font-semibold text-muted-foreground">
            <EntryBulletIcon
              type={activeSession.draft.type}
              status={activeSession.draft.status}
              className="mr-1 size-4 shrink-0 text-foreground"
            />

            <Select
              items={ENTRY_TYPE_OPTIONS}
              value={activeSession.draft.type}
              disabled={isBusy}
              onValueChange={(value) => {
                if (value !== null && isEntryType(value)) {
                  setSession((prev) =>
                    prev === null ? prev : { ...prev, draft: { ...prev.draft, type: value } },
                  );
                }
              }}
            >
              <SelectTrigger id="entry-detail-type" aria-label="Type" variant="ghost">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="min-w-28">
                {ENTRY_TYPE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <span aria-hidden="true" className="px-1 text-muted-foreground/60">
              ·
            </span>

            <span className="py-1 text-xs font-semibold text-muted-foreground">
              {STATUS_DISPLAY[activeSession.draft.status].label}
            </span>
          </div>
        </EntryDetailHeader>
      ) : (
        <EntryDetailHeader onClose={() => onClose()}>
          <h2 className="text-lg font-extrabold tracking-tight">Entry details</h2>
        </EntryDetailHeader>
      );

    return (
      <>
        {header}

        {activeSession !== null ? (
          <EntryDetailForm
            entry={activeSession.baseline}
            draft={activeSession.draft}
            isDirty={isDirty}
            confirmingDelete={activeSession.confirmingDelete}
            errorMessage={activeSession.errorMessage}
            updateMutation={updateMutation}
            deleteMutation={deleteMutation}
            onChangeDraft={(updater) =>
              setSession((prev) => (prev === null ? prev : { ...prev, draft: updater(prev.draft) }))
            }
            onChangeConfirmingDelete={(confirmingDelete) =>
              setSession((prev) => (prev === null ? prev : { ...prev, confirmingDelete }))
            }
            onChangeErrorMessage={(errorMessage) =>
              setSession((prev) => (prev === null ? prev : { ...prev, errorMessage }))
            }
            onSaved={handleSaved}
            onDeleted={handleDeleted}
            onClose={() => onClose()}
          />
        ) : (
          <div className="px-4 py-4 md:px-5">
            {isLoading ? <p className="text-sm text-muted-foreground">Loading entry…</p> : null}

            {error && isEntryNotFoundProblem(error) ? (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Entry not found. It may have been deleted or the link may be invalid.
                </p>
                <Button type="button" variant="outline" size="sm" onClick={() => onClose()}>
                  Close
                </Button>
              </div>
            ) : null}

            {error && !isEntryNotFoundProblem(error) ? (
              <div className="space-y-3">
                <Alert>
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <span>
                    {getApiErrorMessage(error, "Could not load this entry. Please try again.")}
                  </span>
                </Alert>
                <div className="flex gap-2">
                  <Button type="button" size="sm" onClick={() => refetch()}>
                    Retry
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => onClose()}>
                    Close
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </>
    );
  }

  return (
    <>
      {isDocked && entryId !== undefined ? (
        <aside
          aria-label="Entry details"
          data-entry-detail-docked=""
          className="sticky top-0 flex h-dvh w-96 shrink-0 flex-col overflow-hidden border-l surface-detail"
        >
          {renderContent()}
        </aside>
      ) : null}

      {!isDocked ? (
        <ModalOverlay
          open={entryId !== undefined}
          onClose={() => onClose()}
          ariaLabel="Entry details"
          backdropClassName="items-stretch justify-end"
          panelClassName="flex h-full max-h-none w-full flex-col overflow-hidden rounded-none surface-detail shadow-xl md:max-w-md md:border-l"
        >
          {renderContent()}
        </ModalOverlay>
      ) : null}

      <ModalOverlay
        open={blocker.status === "blocked"}
        onClose={() => blocker.reset?.()}
        ariaLabel="Unsaved changes"
        backdropClassName="items-center justify-center p-4"
        panelClassName="w-full max-w-sm rounded-xl border surface-sheet p-5 shadow-xl"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <h2 className="text-lg font-extrabold">Unsaved changes</h2>
            <p className="text-sm text-muted-foreground">
              You have unsaved edits to this entry. Discard them?
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => blocker.reset?.()}>
              Keep editing
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => blocker.proceed?.()}
            >
              Discard changes
            </Button>
          </div>
        </div>
      </ModalOverlay>
    </>
  );
}
