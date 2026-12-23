import { useSyncExternalStore } from "react";
import type { LocalPreference } from "./local-preference";

export function usePreference<Value>(store: LocalPreference<Value>) {
  const value = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  return [value, store.set] as const;
}
