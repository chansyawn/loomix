import { useSyncExternalStore } from "react";
import { z } from "zod";

const storedPreference = z.object({ version: z.int().positive(), value: z.unknown() });

interface PreferenceOptions<Value> {
  key: string;
  schema: z.ZodType<Value>;
  defaultValue: NoInfer<Value>;
  version: number;
  migrate?: (value: unknown, version: number) => unknown;
}

function decode(raw: string | null) {
  if (raw === null) return;
  try {
    return storedPreference.parse(JSON.parse(raw));
  } catch {
    return;
  }
}

export interface PreferenceStorage {
  read: () => string | null;
  write: (value: string | null) => void;
  subscribe: (listener: () => void) => () => void;
}

function browserStorage(key: string): PreferenceStorage {
  return {
    read: () => (typeof window === "undefined" ? null : window.localStorage.getItem(key)),
    write: (value) => {
      if (value === null) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, value);
    },
    subscribe: (listener) => {
      const onStorage = (event: StorageEvent) => {
        if (event.key === key || event.key === null) listener();
      };
      window.addEventListener("storage", onStorage);
      return () => window.removeEventListener("storage", onStorage);
    },
  };
}

export function createLocalPreference<Value>(
  { key, schema, defaultValue: initial, version, migrate }: PreferenceOptions<Value>,
  storage = browserStorage(key),
) {
  storedPreference.shape.version.parse(version);
  const defaultValue = schema.parse(initial);
  const listeners = new Set<() => void>();
  let snapshot = defaultValue;
  let unsubscribe: (() => void) | undefined;
  let lastRaw: string | null | undefined;

  function persist(reset: boolean, source?: string | null) {
    try {
      const current = storage.read();
      if (source !== undefined && current !== source) return;
      lastRaw = current;
      const stored = decode(current);
      if (stored && stored.version > version) return;
      const raw = reset ? null : JSON.stringify({ version, value: snapshot });
      storage.write(raw);
      lastRaw = raw;
    } catch {
      return;
    }
  }

  function read() {
    let raw: string | null;
    try {
      raw = storage.read();
    } catch {
      return;
    }
    if (raw === lastRaw) return;
    lastRaw = raw;
    const stored = decode(raw);
    snapshot = defaultValue;
    if (!stored || stored.version > version) return;
    const outdated = stored.version < version;
    try {
      const value = outdated ? migrate?.(stored.value, stored.version) : stored.value;
      if (value === undefined) return;
      snapshot = schema.parse(value);
      if (outdated) persist(false, raw);
    } catch {
      return;
    }
  }
  function notify() {
    for (const listener of listeners) listener();
  }
  function write(value: Value, reset = false) {
    snapshot = value;
    persist(reset);
    notify();
  }
  return {
    getSnapshot: () => {
      if (!unsubscribe) read();
      return snapshot;
    },
    getServerSnapshot: () => defaultValue,
    set: (value: Value) => write(schema.parse(value)),
    reset: () => write(defaultValue, true),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      if (!unsubscribe) {
        unsubscribe = storage.subscribe(() => {
          read();
          notify();
        });
        read();
      }
      return () => {
        listeners.delete(listener);
        if (!listeners.size) {
          unsubscribe?.();
          unsubscribe = undefined;
        }
      };
    },
  };
}

export function useLocalPreference<Value>(store: ReturnType<typeof createLocalPreference<Value>>) {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
}
