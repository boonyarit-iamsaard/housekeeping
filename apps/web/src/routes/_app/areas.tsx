import { createFileRoute } from "@tanstack/react-router";
import { Lock, Pencil, Plus, Trash2, X } from "lucide-react";
import type { FormEvent } from "react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Area } from "@/core/api/generated/types.gen";
import {
  useAreasQuery,
  useCreateAreaMutation,
  useDeleteAreaMutation,
  useUpdateAreaMutation,
} from "@/features/entries/queries";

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

function AreasPage() {
  const { data: areas = [], isLoading, error } = useAreasQuery();
  const createMutation = useCreateAreaMutation();
  const [newName, setNewName] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = newName.trim();
    if (trimmed.length === 0) {
      setCreateError("Area name is required.");
      return;
    }
    setCreateError(null);
    setNotice(null);
    try {
      await createMutation.mutateAsync({ name: trimmed });
      setNewName("");
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : "Could not create area.");
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Areas</h1>
        <p className="text-sm text-muted-foreground">
          Manage your life domains. Deleting a custom area reassigns its entries to Personal.
        </p>
      </header>

      <form onSubmit={handleCreate} className="space-y-2">
        <div className="flex gap-2">
          <Input
            aria-label="New area name"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder="Add an area..."
            maxLength={100}
          />
          <Button type="submit" disabled={createMutation.isPending}>
            <Plus className="size-4" />
            Add area
          </Button>
        </div>
        {createError ? (
          <p role="alert" className="text-sm text-destructive">
            {createError}
          </p>
        ) : null}
      </form>

      {notice ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-border bg-secondary/50 px-3.5 py-2.5 text-sm text-secondary-foreground"
        >
          <span>{notice}</span>
          <button
            type="button"
            aria-label="Dismiss notice"
            onClick={() => setNotice(null)}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : null}

      {error ? (
        <p className="text-sm text-destructive">
          {error instanceof Error ? error.message : "Could not load areas."}
        </p>
      ) : null}

      {isLoading ? <p className="text-sm text-muted-foreground">Loading...</p> : null}

      {!isLoading && areas.length > 0 ? (
        <ul className="space-y-2" aria-label="Areas list">
          {areas.map((area) => (
            <li key={area.id}>
              <AreaRow
                area={area}
                onDeleted={(name, count) => {
                  setNotice(formatReassignedNotice(name, count));
                }}
              />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

interface AreaRowProps {
  area: Area;
  onDeleted: (name: string, reassignedCount: number) => void;
}

function AreaRow({ area, onDeleted }: Readonly<AreaRowProps>) {
  const updateMutation = useUpdateAreaMutation();
  const deleteMutation = useDeleteAreaMutation();
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(area.name);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [rowError, setRowError] = useState<string | null>(null);

  async function handleSaveRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = draftName.trim();
    if (trimmed.length === 0) {
      setRowError("Area name is required.");
      return;
    }
    setRowError(null);
    try {
      await updateMutation.mutateAsync({ id: area.id, body: { name: trimmed } });
      setEditing(false);
    } catch (err: unknown) {
      setRowError(err instanceof Error ? err.message : "Could not rename area.");
    }
  }

  async function handleConfirmDelete() {
    setRowError(null);
    try {
      const result = await deleteMutation.mutateAsync(area.id);
      setConfirmingDelete(false);
      onDeleted(area.name, result.reassignedCount);
    } catch (err: unknown) {
      setRowError(err instanceof Error ? err.message : "Could not delete area.");
    }
  }

  return (
    <div className="space-y-2 rounded-lg border border-border bg-card px-4 py-3">
      {editing ? (
        <form onSubmit={handleSaveRename} className="flex flex-wrap items-center gap-2">
          <Input
            aria-label={`Rename ${area.name}`}
            value={draftName}
            onChange={(event) => setDraftName(event.target.value)}
            maxLength={100}
            className="min-w-40 flex-1"
            autoFocus
          />
          <Button type="submit" size="sm" disabled={updateMutation.isPending}>
            Save
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setEditing(false);
              setDraftName(area.name);
              setRowError(null);
            }}
          >
            Cancel
          </Button>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">{area.name}</span>
            {area.isProtected ? (
              <span className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                <Lock className="size-3" />
                Protected
              </span>
            ) : null}
          </div>

          {!area.isProtected && confirmingDelete ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">Entries will move to Personal.</span>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleConfirmDelete}
                disabled={deleteMutation.isPending}
              >
                Confirm delete
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setConfirmingDelete(false);
                  setRowError(null);
                }}
              >
                Cancel
              </Button>
            </div>
          ) : null}

          {!area.isProtected && !confirmingDelete ? (
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={`Rename ${area.name}`}
                onClick={() => {
                  setDraftName(area.name);
                  setRowError(null);
                  setEditing(true);
                }}
              >
                <Pencil className="size-3.5" />
                Rename
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={`Delete ${area.name}`}
                onClick={() => {
                  setRowError(null);
                  setConfirmingDelete(true);
                }}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="size-3.5" />
                Delete
              </Button>
            </div>
          ) : null}
        </div>
      )}

      {rowError ? (
        <p role="alert" className="text-xs text-destructive">
          {rowError}
        </p>
      ) : null}
    </div>
  );
}
