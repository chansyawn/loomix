import { useSyncExternalStore } from "react";
import type { LocalPreference } from "./local-preference";

export function usePreferenceValue<Value>(store: LocalPreference<Value>) {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
}

export function usePreference<Value>(store: LocalPreference<Value>) {
  return [usePreferenceValue(store), store.set] as const;
}
