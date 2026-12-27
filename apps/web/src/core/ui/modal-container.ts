import type { RefObject } from "react";
import { createContext } from "react";

/** The open modal dialog. Floating content must render inside it, as the page body sits behind it. */
export const ModalContainerContext = createContext<RefObject<HTMLElement | null> | undefined>(
  undefined,
);
