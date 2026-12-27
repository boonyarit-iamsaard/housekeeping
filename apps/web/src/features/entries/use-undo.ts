import { createContext, useContext } from "react";
import type { Entry } from "@/core/api/generated/types.gen";
import type { UndoAction } from "./undo-model";

export interface EntryUndoPair {
  entry: Readonly<Entry>;
  next: Readonly<Entry>;
}

export interface UndoContextValue {
  showUndo: (action: Readonly<UndoAction>) => void;
  showEntryUndo: (pair: Readonly<EntryUndoPair>) => void;
  clearUndoForEntry: (entryId: string) => void;
}

export const UndoContext = createContext<UndoContextValue | null>(null);

export function useUndo(): UndoContextValue {
  const context = useContext(UndoContext);
  if (context === null) {
    throw new Error("useUndo must be used within UndoProvider");
  }
  return context;
}
