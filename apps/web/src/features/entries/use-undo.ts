import { createContext, useContext } from "react";
import type { EntryUndoPair, UndoAction } from "./undo-model";

export interface UndoContextValue {
  showUndo: (action: Readonly<UndoAction>) => void;
  showEntryUndo: (...pairs: readonly Readonly<EntryUndoPair>[]) => void;
  clearUndoForEntry: (entryId: string) => void;
  /** Where the message shows instead of over the page, while an `UndoSlot` is on screen. */
  setSlot: (slot: HTMLElement | null) => void;
}

export const UndoContext = createContext<UndoContextValue | null>(null);

export function useUndo(): UndoContextValue {
  const context = useContext(UndoContext);
  if (context === null) {
    throw new Error("useUndo must be used within UndoProvider");
  }
  return context;
}
