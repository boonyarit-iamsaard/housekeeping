import { useSyncExternalStore } from "react";
import { getLocalToday } from "./dates";

function subscribe(onChange: () => void) {
  // A timer set for midnight would run late after the computer sleeps.
  const timer = setInterval(onChange, 1000);
  return () => clearInterval(timer);
}

/** Today's date, which moves on while the page stays open. */
export function useLocalToday(): string {
  return useSyncExternalStore(subscribe, getLocalToday);
}
