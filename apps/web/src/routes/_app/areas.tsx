import { createFileRoute } from "@tanstack/react-router";
import { AlertCircle, Lock, Pencil, Plus, Trash2, X } from "lucide-react";
import type { KeyboardEvent, MouseEvent, ReactNode, SubmitEvent } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Folder } from "@/components/ui/folder";
import { Input } from "@/components/ui/input";
import type { Area } from "@/core/api/generated/types.gen";
import { getApiErrorMessage } from "@/core/api/http";
import { cn } from "@/core/ui/cn";
import {
  useAreasQuery,
  useCreateAreaMutation,
  useDeleteAreaMutation,
  useUpdateAreaMutation,
} from "@/features/entries/queries";
import { ListLoadError } from "@/features/entries/view-status";

export const Route = createFileRoute("/_app/areas")({
  component: AreasPage,
});

function formatReassignedNotice(name: string, count: number): string {
  if (count === 0) {
    return `Deleted "${name}". No entries needed reassignment.`;
  }
  const noun = count === 1 ? "entry" : "entries";
  return `Deleted "${name}". Reassigned ${count} ${noun} to Personal.`;
}

/** False once the user has moved on, so a slow save must not pull the focus back. */
function isFocusFree(element: Element | null): boolean {
  const active = document.activeElement;
  return active === null || active === document.body || element?.contains(active) === true;
}

const ROW = "flex min-h-13 items-center gap-2 px-4 hover-only:md:min-h-11";
const ROW_BUTTON = "h-11 flex-1 text-sm md:flex-none hover-only:md:h-8 hover-only:md:text-xs";

function AreasPage() {
  const { data: areas = [], isLoading, isFetching, error, refetch } = useAreasQuery();
  const createMutation = useCreateAreaMutation();
  const [newName, setNewName] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; takesFocus: boolean } | null>(null);
  const newNameRef = useRef<HTMLInputElement>(null);
  const isCreating = createMutation.isPending;

  async function handleCreate(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setCreateError(null);
    setNotice(null);
    try {
      await createMutation.mutateAsync({ name: newName.trim() });
      setNewName("");
    } catch (err: unknown) {
      setCreateError(getApiErrorMessage(err, "Could not add this area. Please try again."));
    }
    if (isFocusFree(form)) {
      newNameRef.current?.focus();
    }
  }

  return (
    <div className="space-y-4 px-3 pb-4 md:px-6 md:pt-4">
      <p className="px-1 text-sm text-muted-foreground md:px-0">
        Manage your life domains. Deleting a custom area reassigns its entries to Personal.
      </p>

      <form onSubmit={handleCreate} className="space-y-2.5">
        <div className="flex items-center gap-2 rounded-lg surface-sheet border border-input p-1.5 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ring">
          <Input
            ref={newNameRef}
            aria-label="New area name"
            value={newName}
            readOnly={isCreating}
            onChange={(event) => {
              setNewName(event.target.value);
              setCreateError(null);
            }}
            placeholder="Add an area..."
            maxLength={100}
            className="border-0 bg-transparent px-2.5 outline-none"
          />
          <Button
            type="submit"
            size="sm"
            disabled={newName.trim().length === 0 || isCreating}
            className="h-10 shrink-0 px-4 text-sm md:h-8 md:px-3 md:text-xs"
          >
            {isCreating ? (
              "Adding…"
            ) : (
              <>
                <Plus className="size-4" />
                Add area
              </>
            )}
          </Button>
        </div>
        {createError ? <ErrorAlert>{createError}</ErrorAlert> : null}
      </form>

      {notice ? (
        <DeletedNotice
          takesFocus={notice.takesFocus}
          onDismiss={(event) => {
            setNotice(null);
            // Only for the keyboard (detail 0): on a phone, focus would open the on-screen one.
            if (event.detail === 0) {
              newNameRef.current?.focus();
            }
          }}
        >
          {notice.text}
        </DeletedNotice>
      ) : null}

      <div>
        <ListLoadError
          isShown={error !== null}
          message="Could not load areas."
          isFetching={isFetching}
          onRetry={() => refetch()}
          className="mx-0 mb-4 lg:mx-0"
        />

        {isLoading ? <AreasSkeleton /> : null}

        {areas.length > 0 ? (
          <Folder
            color="bg-folder-planned"
            frameClassName="rounded-tl-none"
            tab={
              <>
                <span>Areas</span>
                <span>{areas.length}</span>
              </>
            }
          >
            <ul className="surface-sheet divide-y rounded-md" aria-label="Areas list">
              {areas.map((area) => (
                <AreaRow
                  key={area.id}
                  area={area}
                  onDeleted={({ reassignedCount, takesFocus }) =>
                    setNotice({
                      text: formatReassignedNotice(area.name, reassignedCount),
                      takesFocus,
                    })
                  }
                />
              ))}
            </ul>
          </Folder>
        ) : null}
      </div>

      {areas.length === 1 && areas[0]?.isProtected ? (
        <p className="px-1 text-sm text-muted-foreground md:px-0">
          Only {areas[0].name} so far. Add an area to group your entries.
        </p>
      ) : null}
    </div>
  );
}

function ErrorAlert({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <Alert>
      <AlertCircle className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0 break-words">{children}</span>
    </Alert>
  );
}

interface DeletedNoticeProps {
  children: string;
  /** The row that had the focus is gone. */
  takesFocus: boolean;
  onDismiss: (event: MouseEvent<HTMLButtonElement>) => void;
}

function DeletedNotice({ children, takesFocus, onDismiss }: Readonly<DeletedNoticeProps>) {
  const ref = useRef<HTMLOutputElement>(null);
  useEffect(() => {
    if (takesFocus) {
      ref.current?.focus();
    }
  }, [children, takesFocus]);
  return (
    <output
      ref={ref}
      tabIndex={-1}
      className="flex items-center justify-between gap-3 rounded-lg tint py-0.5 pr-1 pl-3.5 text-sm"
    >
      <span className="min-w-0 py-2 break-words">{children}</span>
      <button
        type="button"
        aria-label="Dismiss notice"
        onClick={onDismiss}
        className="flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-current/10 hover-only:md:size-8"
      >
        <X className="size-4" />
      </button>
    </output>
  );
}

function AreasSkeleton() {
  return (
    <div>
      <output className="sr-only">Loading areas</output>
      <Folder color="bg-folder-planned" frameClassName="rounded-tl-none" tab="Areas">
        <div className="surface-sheet divide-y rounded-md">
          {["w-1/4", "w-2/5", "w-1/5", "w-1/3"].map((width) => (
            <div key={width} className={ROW}>
              <div className={cn("h-3 rounded-full bg-muted", width)} />
            </div>
          ))}
        </div>
      </Folder>
    </div>
  );
}

interface AreaRowProps {
  area: Area;
  onDeleted: (result: { reassignedCount: number; takesFocus: boolean }) => void;
}

type RowAction = "rename" | "delete";

function AreaRow({ area, onDeleted }: Readonly<AreaRowProps>) {
  const updateMutation = useUpdateAreaMutation();
  const deleteMutation = useDeleteAreaMutation();
  const [action, setAction] = useState<RowAction | null>(null);
  /** The button that gets the focus back when its action closes. */
  const [lastAction, setLastAction] = useState<RowAction | null>(null);
  const [draftName, setDraftName] = useState(area.name);
  const [rowError, setRowError] = useState<string | null>(null);
  const rowRef = useRef<HTMLLIElement>(null);
  const deleteNoteId = useId();
  const isPending = updateMutation.isPending || deleteMutation.isPending;

  function open(next: RowAction) {
    setDraftName(area.name);
    setRowError(null);
    setLastAction(next);
    setAction(next);
  }

  function close() {
    if (isPending) {
      return;
    }
    setRowError(null);
    setAction(null);
  }

  // Not an Escape layer: several rows can be open, and Escape belongs to the one in use.
  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && action !== null) {
      event.preventDefault();
      close();
    }
  }

  async function handleSaveRename(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = draftName.trim();
    if (trimmed.length === 0) {
      setRowError("Area name is required.");
      return;
    }
    const row = rowRef.current;
    setRowError(null);
    try {
      await updateMutation.mutateAsync({ id: area.id, body: { name: trimmed } });
      setLastAction(isFocusFree(row) ? "rename" : null);
      setAction(null);
    } catch (err: unknown) {
      setRowError(getApiErrorMessage(err, "Could not rename this area. Please try again."));
    }
  }

  async function handleConfirmDelete() {
    const row = rowRef.current;
    setRowError(null);
    try {
      const result = await deleteMutation.mutateAsync(area.id);
      onDeleted({ reassignedCount: result.reassignedCount, takesFocus: isFocusFree(row) });
    } catch (err: unknown) {
      setRowError(getApiErrorMessage(err, "Could not delete this area. Please try again."));
    }
  }

  const name = (
    <span className="block min-w-0 text-base/6.5 font-medium break-words md:text-sm/5.5">
      {area.name}
    </span>
  );

  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- catches Escape from the controls inside
    <li ref={rowRef} onKeyDown={handleKeyDown}>
      {action === "rename" ? (
        <form
          onSubmit={handleSaveRename}
          className={cn(ROW, "py-2.5 max-md:flex-col max-md:items-stretch md:py-1.5")}
        >
          <Input
            aria-label={`Rename ${area.name}`}
            value={draftName}
            readOnly={isPending}
            onChange={(event) => {
              setDraftName(event.target.value);
              setRowError(null);
            }}
            maxLength={100}
            className="h-11 min-w-0 md:flex-1 hover-only:md:h-8"
            autoFocus
          />
          <div className="flex gap-2">
            <Button
              type="submit"
              size="sm"
              focusableWhenDisabled
              disabled={isPending}
              className={ROW_BUTTON}
            >
              {isPending ? "Saving…" : "Save"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isPending}
              onClick={close}
              className={ROW_BUTTON}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      {action === "delete" ? (
        <div className={cn(ROW, "py-2.5 max-md:flex-col max-md:items-stretch md:py-1.5")}>
          <div className="min-w-0 flex-1">
            {name}
            <p id={deleteNoteId} className="text-xs/4.5 text-muted-foreground">
              Entries will move to Personal.
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              focusableWhenDisabled
              disabled={isPending}
              onClick={handleConfirmDelete}
              className={ROW_BUTTON}
            >
              {isPending ? "Deleting…" : "Confirm delete"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              autoFocus
              aria-describedby={deleteNoteId}
              disabled={isPending}
              onClick={close}
              className={ROW_BUTTON}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {action === null ? (
        <div className={cn(ROW, "justify-between py-1")}>
          {name}
          {area.isProtected ? (
            <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
              <Lock className="size-3.5" />
              Protected
            </span>
          ) : (
            <div className="-mr-1.5 flex shrink-0 gap-1 md:mr-0">
              <RowIconButton
                label={`Rename ${area.name}`}
                title="Rename"
                autoFocus={lastAction === "rename"}
                onClick={() => open("rename")}
                className="hover:text-foreground"
              >
                <Pencil className="size-4" />
              </RowIconButton>
              <RowIconButton
                label={`Delete ${area.name}`}
                title="Delete"
                autoFocus={lastAction === "delete"}
                onClick={() => open("delete")}
                className="hover:text-destructive focus-visible:text-destructive"
              >
                <Trash2 className="size-4" />
              </RowIconButton>
            </div>
          )}
        </div>
      ) : null}

      {rowError ? (
        <div className="px-4 pb-2.5">
          <ErrorAlert>{rowError}</ErrorAlert>
        </div>
      ) : null}
    </li>
  );
}

interface RowIconButtonProps {
  label: string;
  title: string;
  autoFocus: boolean;
  onClick: () => void;
  className: string;
  children: ReactNode;
}

function RowIconButton({ label, className, ...props }: Readonly<RowIconButtonProps>) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        "flex size-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover-only:md:size-9",
        className,
      )}
      {...props}
    />
  );
}
