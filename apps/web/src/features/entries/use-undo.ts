import { createContext, useContext } from "react";
import type { UndoAction } from "./undo-model";

export interface UndoContextValue {
  showUndo: (action: Readonly<UndoAction>) => void;
  clearUndoForEntry: (entryId: string) => void;
  dismissUndo: () => void;
}

export const UndoContext = createContext<UndoContextValue | null>(null);

export function useUndo(): UndoContextValue {
  const context = useContext(UndoContext);
  if (context === null) {
    throw new Error("useUndo must be used within UndoProvider");
  }
  return context;
}
