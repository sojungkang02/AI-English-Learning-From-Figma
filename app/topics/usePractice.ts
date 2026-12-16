import { useSyncExternalStore } from "react";

function subscribe(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}

export function usePractice() {
  return useSyncExternalStore(
    subscribe,
    () => location.hash === "#practice",
    () => false,
  );
}
