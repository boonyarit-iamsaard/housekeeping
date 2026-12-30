import { useSyncExternalStore } from "react";

/** Where the desktop layout starts: Tailwind's `md` breakpoint. */
export const DESKTOP_QUERY = "(min-width: 48rem)";

/** Where the collapsible desktop sidebar rail starts: Tailwind's `xl` breakpoint (1280px). */
export const WIDE_DESKTOP_QUERY = "(min-width: 80rem)";

/** Subscribes to a CSS media query, returning `false` during SSR. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onStoreChange) => {
      if (typeof window === "undefined") {
        return () => {};
      }
      const mediaQueryList = window.matchMedia(query);
      mediaQueryList.addEventListener("change", onStoreChange);
      return () => {
        mediaQueryList.removeEventListener("change", onStoreChange);
      };
    },
    () => (typeof window === "undefined" ? false : window.matchMedia(query).matches),
    () => false,
  );
}
